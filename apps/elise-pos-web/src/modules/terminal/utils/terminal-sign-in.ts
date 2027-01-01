import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import type { CorePermission } from "@repo/core";

import { ApiFailure } from "#/lib/api-client";

import type { TerminalApi } from "../api/terminal-api.ts";
import type { DeviceStore } from "./terminal-device-store.ts";
import type { Locks } from "./terminal-locks.ts";
import { isSealedPin } from "./terminal-pin.ts";
import { codeOf, isUnreachable } from "./terminal-problems.ts";
import { heedRevocation } from "./terminal-revocation.ts";

const TRIES = 5;

export type SignInAttempt = { readonly staffId: string; readonly pin: string };

export type SignInDevice = { readonly api: TerminalApi; readonly store: DeviceStore; readonly locks: Locks };

const pinLock = (terminalId: string) => `elise-pin:${terminalId}`;

const locked = () => new ApiFailure("PIN_LOCKED", "Too many wrong tries on this terminal");

export const isLockedHere = async (store: DeviceStore, staffId: string) => (await store.wrongPins(staffId)) >= TRIES;

// -----
// The terminal copy holds a verifier only for active staff allowed at this
// store, so anyone else is not found.
// -----
const checkOnDevice = async (store: DeviceStore, { staffId, pin }: SignInAttempt, noConnection: Error) => {
  const { copy, revoked } = await store.readTill();
  if (revoked) throw new ApiFailure("UNAUTHORIZED", "Pair this terminal first");
  if (copy === null) throw noConnection;
  const member = copy.staff.find((each) => each.id === staffId);
  if (member === undefined) throw new ApiFailure("NOT_FOUND", "Not found");
  if (!(await isSealedPin(member.pinVerifier, pin, await store.pinKey()))) {
    throw new ApiFailure("WRONG_PIN", "That staff PIN is wrong");
  }
  return { id: member.id, name: member.name };
};

// -----
// The server checks the staff PIN while it can be reached. With no connection,
// or no API behind the web app, the terminal checks it against the verifier
// from sync down (ADR 0005).
// -----
const check = async (api: TerminalApi, store: DeviceStore, credential: string, attempt: SignInAttempt) => {
  try {
    return (await heedRevocation(store, () => api.signIn(credential, attempt))).staff;
  } catch (error) {
    if (!(error instanceof Error) || !isUnreachable(error)) throw error;
    return checkOnDevice(store, attempt, error);
  }
};

// -----
// Five wrong tries in a row lock the staff member on this terminal (ADR 0021).
// -----
const counted = async <Value>(store: DeviceStore, staffId: string, attempt: () => Promise<Value>) => {
  if (await isLockedHere(store, staffId)) throw locked();
  try {
    const value = await attempt();
    await store.setWrongPins(staffId, () => 0);
    return value;
  } catch (error) {
    // -----
    // The server answers the fifth wrong try with its own lock (ADR 0023),
    // which counts here too.
    // -----
    if (!(error instanceof Error) || !["WRONG_PIN", "PIN_LOCKED"].includes(codeOf(error) ?? "")) throw error;
    const tries = await store.setWrongPins(staffId, (wrong) => wrong + 1);
    throw tries >= TRIES ? locked() : error;
  }
};

// -----
// One try at a time, so tries made together are each counted.
// -----
export const signInStaff = (
  { api, store, locks }: SignInDevice,
  { credential, terminal }: PairedTerminal,
  attempt: SignInAttempt,
): Promise<TerminalStaffListItem> =>
  locks.request(pinLock(terminal.id), () =>
    counted(store, attempt.staffId, () => check(api, store, credential, attempt)),
  );

export const UNLOCK_PERMISSION: CorePermission = "staff.manage";

export type UnlockAttempt = { readonly staffId: string; readonly managerId: string; readonly pin: string };

// -----
// Only the server checks the manager's staff PIN here, so a lock is opened only
// while the terminal is online. The terminal copy says who may manage staff. The
// server's lock opens first, and the device's only if the server agrees.
// -----
export const unlockStaff = (
  { api, store, locks }: SignInDevice,
  { credential, terminal }: PairedTerminal,
  { staffId, managerId, pin }: UnlockAttempt,
) =>
  locks.request(pinLock(terminal.id), async () => {
    const { copy } = await store.readTill();
    const manager = copy?.staff.find((each) => each.id === managerId);
    if (managerId === staffId || !manager?.permissions.includes(UNLOCK_PERMISSION)) {
      throw new ApiFailure("FORBIDDEN", "Only a manager can unlock a staff member");
    }
    const { token } = await counted(store, managerId, () => api.signIn(credential, { staffId: managerId, pin }));
    await api.unlockPin(credential, token, staffId);
    await store.setWrongPins(staffId, () => 0);
  });
