import { act, render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { TerminalSessionSchema } from "../schemas/terminal-session.ts";
import { deviceStore, type DeviceStore } from "../utils/terminal-device-store.ts";
import { restoreStaff } from "../utils/terminal-restore.ts";
import { sealVerifiers } from "../utils/terminal-pin.ts";
import { deviceRecords } from "./device-records.ts";
import { fakeApi, PAIRED, PAIRING_CODE } from "./fake-api.ts";
import { fakeCopy } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import { fakeVerifier } from "./fake-verifier.ts";
import { cleanup, connection, press, signIn, signOut, type } from "./till.ts";

const SIGNED_IN_AT = Date.parse("2027-01-15T01:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(SIGNED_IN_AT);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const minutes = (count: number) => {
  vi.setSystemTime(Date.now() + count * 60_000);
};

const device = () => ({ api: fakeApi(), databases: new IDBFactory(), locks: fakeLocks() });

const open = ({ api, databases, locks }: ReturnType<typeof device>) =>
  render(<TerminalMain send={api.send} databases={databases} locks={locks} />);

const signedIn = () => screen.findByRole("heading", { name: "Ana Reyes is signed in" });

const staffList = () => screen.findByRole("heading", { name: "Hi there, who’s signing in?" });

const session = async (databases: IDBFactory) => {
  const records = await deviceRecords(databases);
  return records.map((record) => TerminalSessionSchema.safeParse(record)).find((parsed) => parsed.success)?.data;
};

const signedInTerminal = async () => {
  const on = device();
  const view = open(on);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  return { on, view };
};

const refresh = (terminal: Awaited<ReturnType<typeof signedInTerminal>>) => {
  terminal.view.unmount();
  return open(terminal.on);
};

describe("a page loaded again", () => {
  it.each([
    ["with a connection", false],
    ["with none", true],
  ])("keeps the staff member signed in within the idle time, %s", async (_, offline) => {
    const terminal = await signedInTerminal();
    connection(terminal.on.api.network, offline);
    minutes(4);
    refresh(terminal);
    expect(await signedIn()).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });

  it("counts the idle time from the last touch, not from the load", async () => {
    const terminal = await signedInTerminal();
    minutes(3);
    await act(async () => void window.dispatchEvent(new Event("pointerdown")));
    await waitFor(async () => expect((await session(terminal.on.databases))?.activeAt).toBe(SIGNED_IN_AT + 3 * 60_000));
    minutes(4);
    refresh(terminal);
    await signedIn();

    minutes(1);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(await screen.findByRole("heading", { name: "Still there, Ana Reyes?" })).toBeTruthy();
  });

  it("asks for the staff PIN once the idle time has passed", async () => {
    const terminal = await signedInTerminal();
    minutes(5);
    refresh(terminal);
    expect(await staffList()).toBeTruthy();
  });

  it("asks for the staff PIN after they signed out", async () => {
    const terminal = await signedInTerminal();
    await signOut();
    await waitFor(async () => expect(await session(terminal.on.databases)).toBeUndefined());
    refresh(terminal);
    expect(await staffList()).toBeTruthy();
  });
});

describe("what the device keeps of a staff session", () => {
  it("is the staff ID and the two times, and no staff PIN or staff session token", async () => {
    const { on } = await signedInTerminal();
    await waitFor(async () =>
      expect(await session(on.databases)).toEqual({
        staffId: on.api.ana.id,
        signedInAt: SIGNED_IN_AT,
        activeAt: SIGNED_IN_AT,
      }),
    );
    const kept = JSON.stringify(await deviceRecords(on.databases));
    expect(kept).not.toContain(`session-${on.api.ana.id}`);
    expect(kept).not.toContain("4821");
  });
});

const ANA = "01900000-0000-7000-8000-00000000000a";

// -----
// A paired device with Ana in its terminal copy and signed in a minute ago.
// -----
const held = async () => {
  const store = deviceStore(new IDBFactory());
  await store.savePairing(PAIRED);
  const copy = await sealVerifiers(
    { ...fakeCopy(), staff: [{ id: ANA, name: "Ana Reyes", permissions: [], pinVerifier: fakeVerifier("4821") }] },
    await store.pinKey(),
  );
  await store.updateTill((till) => ({ ...till, copy }));
  await store.saveSession({ staffId: ANA, signedInAt: SIGNED_IN_AT, activeAt: SIGNED_IN_AT });
  return store;
};

const HOUR = 60 * 60_000;
const MINUTE = 60_000;

const activeAt = (store: DeviceStore, at: number) => store.touchSession(ANA, at);

describe("restoring a staff session", () => {
  it("lasts until 12 hours after sign-in, however busy the terminal", async () => {
    const store = await held();
    await activeAt(store, SIGNED_IN_AT + 12 * HOUR - MINUTE);
    expect(await restoreStaff(store, SIGNED_IN_AT + 12 * HOUR - 1)).toMatchObject({ staff: { id: ANA } });
    expect(await restoreStaff(store, SIGNED_IN_AT + 12 * HOUR)).toBeNull();
  });

  it.each([
    ["their staff PIN is locked on this terminal", (store: DeviceStore) => store.setWrongPins(ANA, () => 5)],
    [
      "they are no longer in the terminal copy",
      (store: DeviceStore) =>
        store.updateTill((till) => ({ ...till, copy: till.copy === null ? null : { ...till.copy, staff: [] } })),
    ],
    ["the terminal is revoked", (store: DeviceStore) => store.markRevoked()],
    ["the terminal was unpaired", (store: DeviceStore) => store.forgetPairing()],
  ])("is refused when %s", async (_, change) => {
    const store = await held();
    await change(store);
    expect(await restoreStaff(store, SIGNED_IN_AT + MINUTE)).toBeNull();
    expect(await store.readSession()).toBeNull();
  });

  it("is over for good once a terminal copy drops the staff member", async () => {
    const store = await held();
    await store.keepSessionOf([]);
    expect(await restoreStaff(store, SIGNED_IN_AT + MINUTE)).toBeNull();
  });

  it("is not kept going by another staff member's touch", async () => {
    const store = await held();
    await store.touchSession("someone else", SIGNED_IN_AT + 4 * MINUTE);
    expect(await restoreStaff(store, SIGNED_IN_AT + 5 * MINUTE)).toBeNull();
  });
});
