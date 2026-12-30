import { Effect } from "effect";
import { coversStores, PIN_TRIES } from "@repo/core";
import {
  findParty,
  findRole,
  findStaff,
  insertInvite,
  insertPerson,
  insertStaff,
  listStaff,
  listStores,
  setPinFailures,
  setStaffEnded,
  updateStaffAccess,
  updateStaffPin,
} from "@repo/db";

import type {
  Acknowledged,
  ChangeStaffBody,
  CreatedInvite,
  CreateInviteBody,
  CreateStaffBody,
  Staff,
  StaffListItem,
} from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { isPinOf, makePinVerifier } from "#/lib/pin-verifier";
import { requireHeld } from "#/lib/require-held";
import { hashSecretToken, newSecretToken } from "#/lib/secret-token";

const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

type Person = { readonly id: string; readonly name: string };

const newPersonSvc = (deps: AppDeps, tx: Tx, manager: StaffContext, name: string): Effect.Effect<Person, DbError> =>
  Effect.gen(function* () {
    const id = deps.newId<"Staff">();
    yield* dbQuery(() => insertPerson(tx, manager.tenantId, id, name));
    return { id, name };
  });

const findPersonSvc = (
  tx: Tx,
  manager: StaffContext,
  id: string,
): Effect.Effect<Person, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const party = yield* dbQuery(() => findParty(tx, manager.tenantId, id));
    if (party === null) return yield* new NotFound();
    if (party.kind !== "person") {
      return yield* new Refused({ status: 422, code: "NOT_A_PERSON", message: "Only a person can hold a staff role" });
    }
    return { id, name: party.name };
  });

const checkGrantSvc = (
  tx: Tx,
  manager: StaffContext,
  roleId: string,
  storeIds: string[] | null,
): Effect.Effect<void, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    if (!coversStores(manager.storeIds, storeIds)) return yield* new NotFound();
    const stores = yield* dbQuery(() => listStores(tx, manager.tenantId, manager.storeIds));
    const reached = new Set(stores.map((store) => store.id));
    if (!(storeIds ?? []).every((storeId) => reached.has(storeId))) return yield* new NotFound();
    const role = yield* dbQuery(() => findRole(tx, manager.tenantId, roleId));
    if (role === null) return yield* new NotFound();
    yield* requireHeld(manager, role.permissions);
  });

// -----
// The staff role a manager may change: in their tenant, within their stores and
// not ended. The row stays locked until the request's transaction ends.
// -----
const findManagedStaffSvc = (tx: Tx, manager: StaffContext, staffId: string) =>
  Effect.gen(function* () {
    const staff = yield* dbQuery(() => findStaff(tx, manager.tenantId, staffId));
    if (staff === null || !coversStores(manager.storeIds, staff.storeIds)) return yield* new NotFound();
    if (staff.status === "ended") {
      return yield* new Refused({ status: 409, code: "STAFF_ENDED", message: "This staff role has ended" });
    }
    return staff;
  });

export const listStaffSvc = (tx: Tx, manager: StaffContext): Effect.Effect<StaffListItem[], DbError> =>
  Effect.gen(function* () {
    const staff = yield* dbQuery(() => listStaff(tx, manager.tenantId));
    return staff
      .filter(({ storeIds }) => coversStores(manager.storeIds, storeIds))
      .map(({ endedAt, pinFailures, ...item }) => ({
        ...item,
        endedAt: endedAt?.toISOString() ?? null,
        pinLocked: pinFailures >= PIN_TRIES,
      }));
  });

export const setStaffPinSvc = (
  tx: Tx,
  manager: StaffContext,
  staffId: string,
  pin: string,
): Effect.Effect<Acknowledged, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { deadPinVerifier, permissions } = yield* findManagedStaffSvc(tx, manager, staffId);
    yield* requireHeld(manager, permissions);
    if (deadPinVerifier !== null && (yield* Effect.promise(() => isPinOf(deadPinVerifier, pin)))) {
      const message = "A lost terminal held this PIN: choose another";
      return yield* new Refused({ status: 409, code: "PIN_REUSED", message });
    }
    const pinVerifier = yield* Effect.promise(() => makePinVerifier(pin));
    yield* dbQuery(() => updateStaffPin(tx, manager.tenantId, staffId, pinVerifier));
    return { ok: true };
  });

export const unlockStaffPinSvc = (
  tx: Tx,
  manager: StaffContext,
  staffId: string,
): Effect.Effect<Acknowledged, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { permissions } = yield* findManagedStaffSvc(tx, manager, staffId);
    yield* requireHeld(manager, permissions);
    yield* dbQuery(() => setPinFailures(tx, manager.tenantId, staffId, 0));
    return { ok: true };
  });

export const createInviteSvc = (
  deps: AppDeps,
  tx: Tx,
  manager: StaffContext,
  staffId: string,
  { email, phone }: CreateInviteBody,
): Effect.Effect<CreatedInvite, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const staff = yield* findManagedStaffSvc(tx, manager, staffId);
    yield* requireHeld(manager, staff.permissions);
    if (staff.loginId !== null) {
      const message = "This staff member already has a login";
      return yield* new Refused({ status: 409, code: "ALREADY_LINKED", message });
    }
    const token = newSecretToken();
    const tokenHash = yield* Effect.promise(() => hashSecretToken(token));
    const expiresAt = new Date(deps.now() + INVITE_LIFETIME_MS);
    const id = deps.newId<"Invite">();
    const invite = { id, partyId: staffId, email: email ?? null, phone: phone ?? null, tokenHash, expiresAt };
    yield* dbQuery(() => insertInvite(tx, manager.tenantId, invite, new Date(deps.now())));
    return { token, expiresAt: expiresAt.toISOString() };
  });

export const endStaffSvc = (
  deps: AppDeps,
  tx: Tx,
  manager: StaffContext,
  staffId: string,
  endedAt: string | undefined,
): Effect.Effect<Staff, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const staff = yield* findManagedStaffSvc(tx, manager, staffId);
    const end = new Date(endedAt ?? deps.now());
    yield* dbQuery(() => setStaffEnded(tx, manager.tenantId, staffId, end));
    const { id, name, roleId, storeIds } = staff;
    return { id, name, roleId, storeIds, status: "ended", endedAt: end.toISOString() };
  });

// -----
// The manager must hold the role the staff member has now and the one they end
// up with: a demotion would otherwise open the way to their PIN and invite, and
// a change of stores alone would spread permissions the manager lacks (ADR 0022).
// -----
export const changeStaffSvc = (
  tx: Tx,
  manager: StaffContext,
  staffId: string,
  change: ChangeStaffBody,
): Effect.Effect<Staff, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const staff = yield* findManagedStaffSvc(tx, manager, staffId);
    yield* requireHeld(manager, staff.permissions);
    const roleId = change.roleId ?? staff.roleId;
    const storeIds = change.storeIds === undefined ? staff.storeIds : change.storeIds;
    yield* checkGrantSvc(tx, manager, roleId, storeIds);
    yield* dbQuery(() => updateStaffAccess(tx, manager.tenantId, staffId, { roleId, storeIds }));
    return { id: staff.id, name: staff.name, roleId, storeIds, status: "active", endedAt: null };
  });

export const createStaffSvc = (
  deps: AppDeps,
  tx: Tx,
  manager: StaffContext,
  body: CreateStaffBody,
): Effect.Effect<Staff, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { partyId, name = "", roleId, storeIds, pin } = body;
    yield* checkGrantSvc(tx, manager, roleId, storeIds);
    const person =
      partyId === undefined ? yield* newPersonSvc(deps, tx, manager, name) : yield* findPersonSvc(tx, manager, partyId);
    const pinVerifier = yield* Effect.promise(() => makePinVerifier(pin));
    const added = yield* dbQuery(() =>
      insertStaff(tx, manager.tenantId, { partyId: person.id, roleId, storeIds, pinVerifier }),
    );
    if (!added) {
      return yield* new Refused({
        status: 409,
        code: "ALREADY_STAFF",
        message: "This person already has a staff role",
      });
    }
    return { id: person.id, name: person.name, roleId, storeIds, status: "active", endedAt: null };
  });
