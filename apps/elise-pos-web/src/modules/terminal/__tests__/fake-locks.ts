import type { Locks } from "../utils/terminal-locks.ts";

const settled = () => null;

// -----
// The browser's Web Locks, as two tabs of one origin share them: one holder of a
// name at a time, the others in the order they asked.
// -----
export function fakeLocks(): Locks {
  const tails = new Map<string, Promise<null>>();
  return {
    request: <Value>(name: string, work: () => Promise<Value>) => {
      const run = (tails.get(name) ?? Promise.resolve(null)).then(work);
      tails.set(name, run.then(settled, settled));
      return run;
    },
  };
}
