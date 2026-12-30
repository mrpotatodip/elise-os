import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { posShifts } from "./schema/index.ts";

export type NewShift = {
  readonly id: Id<"Shift">;
  readonly storeId: Id<"Store">;
  readonly terminalId: Id<"Terminal">;
  readonly openedBy: Id<"Staff">;
  readonly openingFloat: number;
  readonly openedAt: Date;
};

export type ShiftClose = {
  readonly commandId: string;
  readonly closedBy: string;
  readonly closedAt: Date;
  readonly countedCash: number;
  readonly expectedCash: number;
  readonly variance: number;
  readonly reason: string;
};

export type Shift = {
  readonly id: string;
  readonly openingFloat: number;
  readonly openedBy: string;
  readonly openedAt: Date;
  readonly close: ShiftClose | null;
};

const columns = {
  id: posShifts.id,
  openingFloat: posShifts.openingFloat,
  openedBy: posShifts.openedBy,
  openedAt: posShifts.openedAt,
  commandId: posShifts.closeCommandId,
  closedBy: posShifts.closedBy,
  closedAt: posShifts.closedAt,
  countedCash: posShifts.countedCash,
  expectedCash: posShifts.expectedCash,
  variance: posShifts.variance,
  reason: posShifts.closeReason,
};

type CloseColumns = { readonly [Column in keyof ShiftClose]: ShiftClose[Column] | null };

const toClose = ({ commandId, closedBy, closedAt, countedCash, expectedCash, variance, reason }: CloseColumns) =>
  commandId === null ||
  closedBy === null ||
  closedAt === null ||
  countedCash === null ||
  expectedCash === null ||
  variance === null ||
  reason === null
    ? null
    : { commandId, closedBy, closedAt, countedCash, expectedCash, variance, reason };

const toShift = (row: CloseColumns & Omit<Shift, "close">): Shift => ({
  id: row.id,
  openingFloat: row.openingFloat,
  openedBy: row.openedBy,
  openedAt: row.openedAt,
  close: toClose(row),
});

const onTerminal = (tenantId: Id<"Tenant">, terminalId: Id<"Terminal">) =>
  and(eq(posShifts.tenantId, tenantId), eq(posShifts.terminalId, terminalId));

// -----
// An ID already used is left alone, so a resent open writes nothing. A second
// open shift on the terminal still breaks its unique index.
// -----
export async function insertShift(tx: Tx, tenantId: Id<"Tenant">, shift: NewShift): Promise<void> {
  await tx
    .insert(posShifts)
    .values({ tenantId, ...shift })
    .onConflictDoNothing({ target: [posShifts.tenantId, posShifts.id] });
}

// -----
// The row stays locked until the request's transaction ends, so of two closes
// sent at once the second finds the shift closed.
// -----
export async function findShift(tx: Tx, tenantId: Id<"Tenant">, terminalId: Id<"Terminal">, shiftId: string) {
  const [row] = await tx
    .select(columns)
    .from(posShifts)
    .where(and(onTerminal(tenantId, terminalId), eq(posShifts.id, shiftId)))
    .for("update");
  return row === undefined ? null : toShift(row);
}

export async function findOpenShift(tx: Tx, tenantId: Id<"Tenant">, terminalId: Id<"Terminal">) {
  const [row] = await tx
    .select(columns)
    .from(posShifts)
    .where(and(onTerminal(tenantId, terminalId), isNull(posShifts.closedAt)));
  return row === undefined ? null : toShift(row);
}

export async function findLastClosedShift(tx: Tx, tenantId: Id<"Tenant">, terminalId: Id<"Terminal">) {
  const [row] = await tx
    .select(columns)
    .from(posShifts)
    .where(and(onTerminal(tenantId, terminalId), isNotNull(posShifts.closedAt)))
    .orderBy(desc(posShifts.closedAt), desc(posShifts.id))
    .limit(1);
  return row === undefined ? null : toShift(row);
}

// -----
// Locked until the request's transaction ends, as in `findShift`, so no close
// runs while a payment joins the shift.
// -----
export async function lockOpenShift(tx: Tx, tenantId: Id<"Tenant">, terminalId: Id<"Terminal">) {
  const [row] = await tx
    .select({ id: posShifts.id })
    .from(posShifts)
    .where(and(onTerminal(tenantId, terminalId), isNull(posShifts.closedAt)))
    .for("update");
  return row?.id ?? null;
}

export async function setShiftClosed(tx: Tx, tenantId: Id<"Tenant">, shiftId: string, close: ShiftClose) {
  const { commandId, reason, ...rest } = close;
  await tx
    .update(posShifts)
    .set({ ...rest, closeCommandId: commandId, closeReason: reason })
    .where(and(eq(posShifts.tenantId, tenantId), eq(posShifts.id, shiftId)));
}
