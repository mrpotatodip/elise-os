import { SyncCommandSchema } from "@repo/contracts";
import { IDBFactory } from "fake-indexeddb";
import { createRoot } from "react-dom/client";

import { TerminalMain, TerminalUnreadable } from "#/modules/terminal";

import { IDLE_TIME } from "../src/modules/terminal/utils/terminal-idle.ts";
import { writeDeviceRecord } from "../src/modules/terminal/__tests__/device-records.ts";
import { fakeApi, PAIRED } from "../src/modules/terminal/__tests__/fake-api.ts";
import { fakeLocks } from "../src/modules/terminal/__tests__/fake-locks.ts";
import { deviceStore } from "../src/modules/terminal/utils/terminal-device-store.ts";
import "./gallery.css";

// -----
// Every screen a person can meet before signing in, each on a device that lives
// in memory and a fake API. Nothing here touches a paired till or a database.
// -----
type Api = ReturnType<typeof fakeApi>;

type Screen = {
  readonly title: string;
  readonly prepare: (api: Api, databases: IDBFactory) => Promise<void> | void;
  readonly presses?: readonly string[];
  readonly after?: () => void;
};

// -----
// A tablet that slept past the idle time, as its clock and the wake event tell it.
// -----
const sleep = () => {
  const now = Date.now;
  Date.now = () => now() + IDLE_TIME;
  document.dispatchEvent(new Event("visibilitychange"));
};

const SIGN_IN = ["Ana Reyes", "1", "1", "1", "1", "Sign in"];

const paired = (_: Api, databases: IDBFactory) => deviceStore(databases).savePairing(PAIRED);

const UUID = "01900000-0000-7000-8000-000000000010";

const unreadablePairing = async (api: Api, databases: IDBFactory) => {
  await paired(api, databases);
  const command = SyncCommandSchema.parse({
    commandId: UUID,
    staffId: UUID,
    at: "2026-12-30T01:00:00.000Z",
    type: "shift.open",
    body: { id: UUID, openingFloat: 0 },
  });
  await deviceStore(databases).updateTill((till) => ({
    ...till,
    queue: [{ command, label: command.type, status: "waiting", code: null, flags: [], inCopy: false, seen: false }],
  }));
  await writeDeviceRecord(databases, "pairing", "from another version");
};

const SCREENS = {
  pairing: { title: "Pairing", prepare: () => {} },
  staff: { title: "Who is signing in", prepare: paired },
  pin: { title: "Staff PIN", prepare: paired, presses: ["Ana Reyes"] },
  locked: {
    title: "Locked",
    prepare: async (api, databases) => {
      api.serverLock(api.ana.id);
      await paired(api, databases);
    },
    presses: SIGN_IN,
  },
  idle: { title: "Idle", prepare: paired, presses: ["Ana Reyes", "4", "8", "2", "1", "Sign in"], after: sleep },
  "new-pin": {
    title: "New staff PIN needed",
    prepare: async (api, databases) => {
      api.ana.pin = null;
      await paired(api, databases);
    },
    presses: SIGN_IN,
  },
  unpaired: {
    title: "No longer paired",
    prepare: async (api, databases) => {
      api.revoke();
      await paired(api, databases);
    },
  },
  unreadable: { title: "Pairing unreadable", prepare: unreadablePairing },
  "cannot-open": { title: "Cannot open", prepare: () => {} },
} satisfies Record<string, Screen>;

const pause = () => new Promise((resolve) => setTimeout(resolve, 50));

const buttonNamed = (name: string) =>
  [...document.querySelectorAll("button")].find((button) => {
    const text = button.textContent?.trim() ?? "";
    return !button.disabled && (name.length === 1 ? text === name : text.endsWith(name));
  });

const appears = async (name: string) => {
  let button = buttonNamed(name);
  for (let tried = 0; button === undefined && tried < 100; tried += 1) {
    await pause();
    button = buttonNamed(name);
  }
  return button;
};

const press = async (name: string) => {
  const button = await appears(name);
  button?.click();
  await pause();
};

function GalleryIndex() {
  return (
    <ul className="mx-auto max-w-md space-y-2 p-6">
      {Object.entries(SCREENS).map(([name, { title }]) => (
        <li key={name}>
          <a className="underline" href={`?screen=${name}`}>
            {title}
          </a>
        </li>
      ))}
    </ul>
  );
}

const show = async (container: HTMLElement) => {
  const name = new URLSearchParams(window.location.search).get("screen") ?? "";
  const screen: Screen | undefined = Object.entries(SCREENS).find(([key]) => key === name)?.[1];
  const root = createRoot(container);
  if (screen === undefined) return root.render(<GalleryIndex />);
  if (name === "cannot-open") return root.render(<TerminalUnreadable />);
  const api = fakeApi();
  const databases = new IDBFactory();
  await screen.prepare(api, databases);
  root.render(<TerminalMain send={api.send} databases={databases} locks={fakeLocks()} />);
  for (const label of screen.presses ?? []) await press(label);
  // -----
  // The signed-in screen has to be up before anything can happen to it.
  // -----
  if (screen.after === undefined) return;
  await appears("Sign out");
  screen.after();
};

const container = document.getElementById("root");
if (container !== null) void show(container);
