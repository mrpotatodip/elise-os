export const IDLE_TIME = 5 * 60_000;
const CHECK_EVERY = 1000;
const ACTIVITY = ["pointerdown", "keydown", "click"] as const;
const WAKES = ["visibilitychange", "focus", "pageshow"] as const;

// -----
// A clock set back counts like one run forward.
// -----
export const isIdle = (activeAt: number, now: number) => Math.abs(now - activeAt) >= IDLE_TIME;

// -----
// Watches one signed-in screen for five minutes with no touch or key press. A
// device that slept runs no timer, so the time is checked again as it wakes and
// before a touch counts: that touch must not start the five minutes again.
// -----
export function idleClock(startedAt: number, onActive: (activeAt: number) => void) {
  let activeAt = startedAt;
  let idle = false;
  const listeners = new Set<() => void>();
  const set = (next: boolean) => {
    idle = next;
    for (const changed of listeners) changed();
  };
  const check = () => {
    if (!idle && isIdle(activeAt, Date.now())) set(true);
  };
  const act = () => {
    check();
    if (idle) return;
    activeAt = Date.now();
    onActive(activeAt);
  };
  return {
    idle: () => idle,
    restart: () => {
      activeAt = Date.now();
      set(false);
    },
    subscribe: (changed: () => void) => {
      listeners.add(changed);
      for (const name of ACTIVITY) window.addEventListener(name, act, true);
      for (const name of WAKES) window.addEventListener(name, check, true);
      const timer = setInterval(check, CHECK_EVERY);
      check();
      return () => {
        listeners.delete(changed);
        for (const name of ACTIVITY) window.removeEventListener(name, act, true);
        for (const name of WAKES) window.removeEventListener(name, check, true);
        clearInterval(timer);
      };
    },
  };
}
