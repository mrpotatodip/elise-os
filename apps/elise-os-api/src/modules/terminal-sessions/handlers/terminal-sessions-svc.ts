import { Effect } from "effect";
import { PIN_TRIES } from "@repo/core";
import { findStoreStaff, listStoreStaff, lockPinFailures, setPinFailures } from "@repo/db";

import type {
  Acknowledged,
  CurrentStaffSession,
  SignInStaffBody,
  StaffSession,
  TerminalStaffListItem,
} from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { isPinOf } from "#/lib/pin-verifier";
import { requireHeld } from "#/lib/require-held";
import { newStaffSession } from "#/lib/staff-session-token";

export const listSignInStaffSvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<TerminalStaffListItem[], DbError> =>
  dbQuery(() => listStoreStaff(tx, terminal.tenantId, terminal.storeId));

const findHereSvc = (tx: Tx, terminal: TerminalRef, staffId: string) =>
  Effect.gen(function* () {
    const staff = yield* dbQuery(() => findStoreStaff(tx, terminal.tenantId, terminal.storeId, staffId));
    return staff ?? (yield* new NotFound());
  });

// -----
// The counted try has to outlive the refusal, or a lock never closes.
// -----
const locked = () => {
  const message = "Too many wrong tries: a manager has to unlock this staff PIN";
  return new Refused({ status: 423, code: "PIN_LOCKED", message, keepsWrites: true });
};

export const unlockStaffSvc = (
  tx: Tx,
  terminal: TerminalRef,
  actor: StaffContext,
  staffId: string,
): Effect.Effect<Acknowledged, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { id, permissions } = yield* findHereSvc(tx, terminal, staffId);
    if (id === actor.staffId) {
      const message = "Another manager has to unlock you";
      return yield* new Refused({ status: 403, code: "FORBIDDEN", message });
    }
    yield* requireHeld(actor, permissions);
    yield* dbQuery(() => setPinFailures(tx, terminal.tenantId, id, 0));
    return { ok: true };
  });

export const signInStaffSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  { staffId, pin }: SignInStaffBody,
): Effect.Effect<StaffSession, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { id, name, pinVerifier } = yield* findHereSvc(tx, terminal, staffId);
    if (pinVerifier === null) {
      const message = "Ask a manager to set a new staff PIN for you";
      return yield* new Refused({ status: 409, code: "PIN_NOT_SET", message });
    }
    const failures = yield* dbQuery(() => lockPinFailures(tx, terminal.tenantId, id));
    if (failures >= PIN_TRIES) return yield* locked();
    if (!(yield* Effect.promise(() => isPinOf(pinVerifier, pin)))) {
      yield* dbQuery(() => setPinFailures(tx, terminal.tenantId, id, failures + 1));
      if (failures + 1 >= PIN_TRIES) return yield* locked();
      const message = "That staff PIN is wrong";
      return yield* new Refused({ status: 401, code: "WRONG_PIN", message, keepsWrites: true });
    }
    if (failures > 0) yield* dbQuery(() => setPinFailures(tx, terminal.tenantId, id, 0));
    const session = yield* Effect.promise(() =>
      newStaffSession(deps.authSecret, terminal.id, id, deps.now(), pinVerifier),
    );
    return { ...session, staff: { id, name } };
  });

export const currentStaffSessionSvc = (
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
): Effect.Effect<CurrentStaffSession, DbError | NotFound> =>
  Effect.gen(function* () {
    const { id, name } = yield* findHereSvc(tx, terminal, staff.staffId);
    return { staff: { id, name }, terminalId: terminal.id, storeId: terminal.storeId };
  });
