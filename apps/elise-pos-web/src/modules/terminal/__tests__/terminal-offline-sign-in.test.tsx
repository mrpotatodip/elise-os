import { TerminalCopySchema } from "@repo/contracts";
import { render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { deviceRecords } from "./device-records.ts";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { verifierHash } from "./fake-verifier.ts";
import { cleanup, connection, enterPin, press, signIn, signOut, type } from "./till.ts";

afterEach(cleanup);

const device = () => ({ databases: new IDBFactory(), locks: fakeLocks() });

const open = (api: ReturnType<typeof fakeApi>, on: ReturnType<typeof device>) =>
  render(<TerminalMain send={api.send} databases={on.databases} locks={on.locks} />);

// -----
// A paired terminal that has downloaded its terminal copy, with nobody signed
// in and then no network.
// -----
const offlineAtSignIn = async (api = fakeApi(), on = device()) => {
  const view = open(api, on);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  await signOut();
  connection(api.network, true);
  return { api, on, view };
};

const signedIn = (name: string) => screen.findByRole("heading", { name: `${name} is signed in` });

const alert = async () => (await screen.findByRole("alert")).textContent;

describe("signing in with the network off", () => {
  it("signs a staff member in with the right staff PIN and refuses a wrong one", async () => {
    await offlineAtSignIn();
    await signIn(/Ana Reyes/u, "1111");
    expect(await alert()).toBe("That staff PIN is wrong");
    enterPin("4821");
    expect(await signedIn("Ana Reyes")).toBeTruthy();
  });

  it("lists the staff of the terminal copy after the app is reopened", async () => {
    const { api, on, view } = await offlineAtSignIn();
    view.unmount();
    open(api, on);
    await signIn(/Ben Cruz/u, "135790");
    expect(await signedIn("Ben Cruz")).toBeTruthy();
  });
});

// -----
// A device that answers the first read, of the pairing, and holds every later
// one until released.
// -----
class HeldRequest extends EventTarget {
  result: IDBDatabase | null = null;
}

const slowDevice = (databases: IDBFactory) => {
  const gate = Promise.withResolvers<null>();
  let opened = 0;
  const openSlowly = (name: string, version?: number) => {
    opened += 1;
    if (opened === 1) return databases.open(name, version);
    const held = new HeldRequest();
    void gate.promise.then(() => {
      const request = databases.open(name, version);
      request.addEventListener("success", () => {
        held.result = request.result;
        held.dispatchEvent(new Event("success"));
      });
      return null;
    });
    return held;
  };
  const slow = Object.assign(new IDBFactory(), { open: openSlowly });
  return { databases: slow, opened: () => opened, release: () => gate.resolve(null) };
};

describe("opening a paired terminal", () => {
  it("shows that it is loading until the device has answered what it holds", async () => {
    const { api, on, view } = await offlineAtSignIn();
    view.unmount();
    const slow = slowDevice(on.databases);
    open(api, { databases: slow.databases, locks: on.locks });
    await waitFor(() => expect(slow.opened()).toBeGreaterThan(1));
    expect(screen.getByRole("status").textContent).toBe("Loading…");
    expect(screen.queryByRole("heading", { name: "Hi there, who’s signing in?" })).toBeNull();
    slow.release();
    expect(await screen.findByRole("heading", { name: "Hi there, who’s signing in?" })).toBeTruthy();
  });
});

describe("signing in while the web app answers and the API does not", () => {
  it.each([
    ["no envelope", () => new Response("Service Unavailable", { status: 503 })],
    [
      "the API's own error",
      () => Response.json({ data: null, error: { code: "INTERNAL_ERROR", message: "Error" } }, { status: 500 }),
    ],
  ])("checks the staff PIN on the terminal (%s)", async (_, answer) => {
    const { api, on, view } = await offlineAtSignIn();
    view.unmount();
    api.network.down = answer;
    connection(api.network, false);
    open(api, on);
    await signIn(/Ana Reyes/u, "4821");
    expect(await signedIn("Ana Reyes")).toBeTruthy();
  });
});

describe("what the device keeps to check a staff PIN", () => {
  it("is a key that cannot be exported, and no staff PIN or verifier as the server sent it", async () => {
    const { on } = await offlineAtSignIn();
    await signIn(/Ben Cruz/u, "135790");
    await signedIn("Ben Cruz");

    const records = await deviceRecords(on.databases);
    const keys = records.filter((record) => record instanceof CryptoKey);
    expect(keys.map((key) => [key.algorithm.name, key.extractable])).toEqual([["HMAC", false]]);
    for (const key of keys) {
      await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow(/not extractable/u);
    }
    const kept = JSON.stringify(records);
    expect(kept).not.toContain("135790");
    expect(kept).not.toContain(verifierHash("135790"));
    expect(kept).not.toContain(verifierHash("4821"));
  });
});

// -----
// The names whose verifiers the terminal holds.
// -----
const heldStaff = async (databases: IDBFactory) => {
  const records = await deviceRecords(databases);
  const copy = records.map((record) => TerminalCopySchema.safeParse(record)).find((parsed) => parsed.success);
  return copy?.data?.staff.map((member) => member.name);
};

const syncNow = (api: ReturnType<typeof fakeApi>) => {
  connection(api.network, true);
  connection(api.network, false);
};

describe("a staff member whose staff role ended", () => {
  it("is not listed offline after the sync that drops their verifier", async () => {
    const { api, on, view } = await offlineAtSignIn();
    api.ana.ended = true;
    syncNow(api);
    await waitFor(async () => expect(await heldStaff(on.databases)).toEqual(["Ben Cruz"]));

    connection(api.network, true);
    view.unmount();
    open(api, on);
    expect(await screen.findByRole("button", { name: /Ben Cruz/u })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ana Reyes/u })).toBeNull();
  });

  it("is refused offline even when chosen before that sync", async () => {
    const { api, on } = await offlineAtSignIn();
    await press(/Ana Reyes/u);
    api.ana.ended = true;
    syncNow(api);
    await waitFor(async () => expect(await heldStaff(on.databases)).toEqual(["Ben Cruz"]));

    connection(api.network, true);
    enterPin("4821");
    expect(await alert()).toBe("Ana Reyes cannot sign in on this terminal. Their staff role may have ended.");
  });
});

// -----
// A wrong try is over when its alert shows. Leaving then clears it, so the next
// alert is the next try's.
// -----
const wrongTry = async (name: RegExp, pin = "1111") => {
  await signIn(name, pin);
  await screen.findByRole("alert");
  await press("I’m someone else");
};

const wrongTries = async (times: number, name: RegExp) => {
  for (let tried = 0; tried < times; tried += 1) await wrongTry(name);
};

const locked = (name: string) => screen.findByRole("heading", { name: `${name} is locked` });

describe("five wrong tries", () => {
  it("lock that staff member on that terminal, also after a restart and online, and no one else", async () => {
    const { api, on, view } = await offlineAtSignIn();
    await wrongTries(4, /Ana Reyes/u);
    await signIn(/Ana Reyes/u, "1111");
    expect(await locked("Ana Reyes")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();

    view.unmount();
    open(api, on);
    await signIn(/Ana Reyes/u, "4821");
    expect(await locked("Ana Reyes")).toBeTruthy();

    connection(api.network, false);
    await press("I’m someone else");
    await signIn(/Ana Reyes/u, "4821");
    expect(await locked("Ana Reyes")).toBeTruthy();

    connection(api.network, true);
    await press("I’m someone else");
    await signIn(/Ben Cruz/u, "135790");
    expect(await signedIn("Ben Cruz")).toBeTruthy();
  });

  it("online lock the terminal too, so the fifth cannot be got back by going offline", async () => {
    const { api } = await offlineAtSignIn();
    connection(api.network, false);
    await wrongTries(4, /Ana Reyes/u);
    await signIn(/Ana Reyes/u, "1111");
    await locked("Ana Reyes");
    connection(api.network, true);
    await press("I’m someone else");
    await signIn(/Ana Reyes/u, "4821");
    expect(await locked("Ana Reyes")).toBeTruthy();
  });

  it("are counted from the last right staff PIN, online or not", async () => {
    const { api } = await offlineAtSignIn();
    await wrongTries(2, /Ana Reyes/u);
    connection(api.network, false);
    await wrongTries(2, /Ana Reyes/u);
    await signIn(/Ana Reyes/u, "4821");
    await signedIn("Ana Reyes");
    await signOut();

    await wrongTries(4, /Ana Reyes/u);
    await signIn(/Ana Reyes/u, "4821");
    expect(await signedIn("Ana Reyes")).toBeTruthy();
  });
});

// -----
// The named staff member is locked, and their locked screen is showing.
// -----
const lockedOut = async (name: string) => {
  const terminal = await offlineAtSignIn();
  await wrongTries(4, new RegExp(name, "u"));
  await signIn(new RegExp(name, "u"), "1111");
  await locked(name);
  return terminal;
};

const unlockAs = async (manager: RegExp, pin: string) => {
  await press(manager);
  enterPin(pin, "Unlock");
};

describe("unlocking a locked staff member", () => {
  it("is done by a manager while the terminal is online", async () => {
    const { api } = await lockedOut("Ana Reyes");
    connection(api.network, false);
    await unlockAs(/Ben Cruz/u, "135790");
    expect(await screen.findByText("What’s your staff PIN?")).toBeTruthy();
    enterPin("4821");
    expect(await signedIn("Ana Reyes")).toBeTruthy();
  });

  it("cannot be done with the network off", async () => {
    const { api } = await lockedOut("Ana Reyes");
    await unlockAs(/Ben Cruz/u, "135790");
    expect(await screen.findByText("No connection. Check the network and try again.")).toBeTruthy();
    connection(api.network, false);
    await press("I’m someone else");
    await signIn(/Ana Reyes/u, "4821");
    expect(await locked("Ana Reyes")).toBeTruthy();
  });

  it("opens the server's lock too, so the right staff PIN signs in online", async () => {
    const { api } = await lockedOut("Ana Reyes");
    api.serverLock(api.ana.id);
    connection(api.network, false);
    await unlockAs(/Ben Cruz/u, "135790");
    await screen.findByText("What’s your staff PIN?");
    enterPin("4821");
    expect(await signedIn("Ana Reyes")).toBeTruthy();
  });

  it("keeps the terminal's lock when the server refuses to unlock", async () => {
    const { api } = await lockedOut("Ana Reyes");
    api.unlockRefusal.on = true;
    connection(api.network, false);
    await unlockAs(/Ben Cruz/u, "135790");
    expect(await screen.findByText("You cannot unlock that staff member")).toBeTruthy();
    await press("I’m someone else");
    await signIn(/Ana Reyes/u, "4821");
    expect(await locked("Ana Reyes")).toBeTruthy();
  });

  it("is what a staff member locked at the server only is offered", async () => {
    const { api } = await offlineAtSignIn();
    api.serverLock(api.ana.id);
    connection(api.network, false);
    await signIn(/Ana Reyes/u, "4821");
    expect(await locked("Ana Reyes")).toBeTruthy();
    await unlockAs(/Ben Cruz/u, "135790");
    await screen.findByText("What’s your staff PIN?");
    enterPin("4821");
    expect(await signedIn("Ana Reyes")).toBeTruthy();
  });

  it("is offered to no one without the permission to manage staff", async () => {
    await lockedOut("Ben Cruz");
    expect(screen.queryByRole("button", { name: /Ana Reyes/u })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ben Cruz/u })).toBeNull();
  });

  it("locks a manager who gets their own staff PIN wrong five times there", async () => {
    const { api } = await lockedOut("Ana Reyes");
    connection(api.network, false);
    for (let tried = 0; tried < 4; tried += 1) {
      await unlockAs(/Ben Cruz/u, "111111");
      await screen.findByText("That staff PIN is wrong");
      await press("Back");
    }
    await unlockAs(/Ben Cruz/u, "111111");
    await screen.findByText("Too many wrong tries on this terminal");
    await press("I’m someone else");
    await signIn(/Ben Cruz/u, "135790");
    expect(await locked("Ben Cruz")).toBeTruthy();
  });
});
