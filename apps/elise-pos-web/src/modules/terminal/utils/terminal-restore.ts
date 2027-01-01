import type { TerminalStaffListItem } from "@repo/contracts";

import type { DeviceStore } from "./terminal-device-store.ts";
import { isIdle } from "./terminal-idle.ts";
import { isLockedHere } from "./terminal-sign-in.ts";

// -----
// A staff session lasts 12 hours (ADR 0012).
// -----
export const SESSION_LIMIT = 12 * 60 * 60_000;

export type Restored = { readonly staff: TerminalStaffListItem; readonly activeAt: number };

// -----
// Who is still signed in after the page is loaded again, with or without a
// connection (ADR 0043). A session that may not be restored is dropped, so a
// later change cannot bring it back.
// -----
export async function restoreStaff(store: DeviceStore, now: number): Promise<Restored | null> {
  const session = await store.readSession();
  if (session === null) return null;
  const { staffId, signedInAt, activeAt } = session;
  const { copy, revoked } = await store.readTill();
  const member = copy?.staff.find((each) => each.id === staffId);
  const refused =
    revoked ||
    member === undefined ||
    isIdle(activeAt, now) ||
    Math.abs(now - signedInAt) >= SESSION_LIMIT ||
    (await isLockedHere(store, staffId));
  if (refused) {
    await store.clearSession();
    return null;
  }
  return { staff: { id: member.id, name: member.name }, activeAt };
}
