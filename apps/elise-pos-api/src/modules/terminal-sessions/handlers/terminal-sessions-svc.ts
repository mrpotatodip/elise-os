import { Effect } from "effect";
import { findStoreStaff, listStoreStaff } from "@repo/db";

import type { CurrentStaffSession, SignInStaffBody, StaffSession, TerminalStaffListItem } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { isPinOf } from "#/lib/pin-verifier";
import { newStaffSession } from "#/lib/staff-session-token";

export const listSignInStaffSvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<TerminalStaffListItem[], DbError> =>
  dbQuery(() => listStoreStaff(tx, terminal.tenantId, terminal.storeId));

const findHereSvc = (tx: Tx, terminal: TerminalRef, staffId: string) =>
  Effect.gen(function* () {
    const staff = yield* dbQuery(() => findStoreStaff(tx, terminal.tenantId, terminal.storeId, staffId));
    return staff ?? (yield* new NotFound());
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
    if (!(yield* Effect.promise(() => isPinOf(pinVerifier, pin)))) {
      return yield* new Refused({ status: 401, code: "WRONG_PIN", message: "That staff PIN is wrong" });
    }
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
