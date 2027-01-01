import { useState, useSyncExternalStore } from "react";

import { idleClock } from "../utils/terminal-idle.ts";
import { useTerminalDevice } from "./use-terminal-device.ts";

// -----
// Each touch or key press is also kept on the device, so a page loaded again
// knows how long the terminal has been left alone.
// -----
export function useTerminalIdle(staffId: string, activeAt: number) {
  const { store } = useTerminalDevice();
  const [clock] = useState(() => idleClock(activeAt, (at) => void store.touchSession(staffId, at)));
  const idle = useSyncExternalStore(clock.subscribe, clock.idle);
  return { idle, restart: clock.restart };
}
