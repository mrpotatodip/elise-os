import type { Instant } from "./time.ts";

export function isStaffActive(endedAt: Instant | null, at: Instant): boolean {
  return endedAt === null || at < endedAt;
}
