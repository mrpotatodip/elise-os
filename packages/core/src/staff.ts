import type { Id } from "./ids.ts";
import type { Instant } from "./time.ts";

// -----
// A staff role with no store list reaches every store. A manager gives or
// changes only what their own stores cover, or a manager of one store could
// take over a staff role of another.
// -----
export function coversStores(mine: readonly Id<"Store">[] | null, theirs: readonly string[] | null): boolean {
  if (mine === null) return true;
  const reached: readonly string[] = mine;
  return theirs !== null && theirs.every((storeId) => reached.includes(storeId));
}

// -----
// Wrong staff PIN tries in a row that lock the staff member (ADR 0021, 0023).
// -----
export const PIN_TRIES = 5;

export function holdsEvery(mine: readonly string[], theirs: readonly string[]): boolean {
  return theirs.every((permission) => mine.includes(permission));
}

export function isStaffActive(endedAt: Instant | null, at: Instant): boolean {
  return endedAt === null || at < endedAt;
}
