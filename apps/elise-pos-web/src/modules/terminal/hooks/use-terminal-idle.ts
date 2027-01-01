import { useState, useSyncExternalStore } from "react";

import { idleClock } from "../utils/terminal-idle.ts";

export function useTerminalIdle() {
  const [clock] = useState(idleClock);
  const idle = useSyncExternalStore(clock.subscribe, clock.idle);
  return { idle, restart: clock.restart };
}
