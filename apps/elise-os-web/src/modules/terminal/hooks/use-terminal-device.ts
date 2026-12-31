import { createContext, use } from "react";

import type { WebModules } from "#/lib/terminal-module";

import type { TerminalApi } from "../api/terminal-api.ts";
import type { DeviceStore } from "../utils/terminal-device-store.ts";
import type { Locks } from "../utils/terminal-locks.ts";

export type TerminalDevice = {
  readonly api: TerminalApi;
  readonly store: DeviceStore;
  readonly locks: Locks;
  readonly modules: WebModules;
};

export const TerminalDeviceContext = createContext<TerminalDevice | null>(null);

export function useTerminalDevice() {
  const device = use(TerminalDeviceContext);
  if (device === null) throw new Error("No terminal device here: render inside TerminalMain");
  return device;
}
