import { Effect } from "effect";
import { parseId } from "@repo/core";
import { loadPriceData, lockOrder } from "@repo/db";
import { POS_MANIFEST, resolveBundle, resolvePrice } from "@repo/pos";

import type { PosSyncCommand, QueuedCommand } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { ApiModule, SellLine } from "#/lib/api-module";
import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { MODULE_OFF_MESSAGE, onModules } from "#/lib/require-module";
import type { WriteError } from "#/lib/write-query";
import { quickAddCustomerSvc } from "#/modules/customers/handlers";
import { sellBundleSvc } from "#/modules/orders/handlers/bundles-svc";
import {
  moveOrderLineSvc,
  splitOrderLineSvc,
  voidOrderLineSvc,
  voidOrderSvc,
} from "#/modules/orders/handlers/changes-svc";
import { addOrderLineSvc, customerOf, saleOf } from "#/modules/orders/handlers/lines-svc";
import { createOrderGroupSvc } from "#/modules/orders/handlers/order-groups-svc";
import { openOrderSvc } from "#/modules/orders/handlers/orders-svc";
import { closeShiftSvc, openShiftSvc } from "#/modules/shifts/handlers";

import { recordQueuedPaymentSvc } from "./payment-svc";

type LineCommand = Extract<PosSyncCommand, { type: "order.add_line" }>;
type BundleCommand = Extract<PosSyncCommand, { type: "order.sell_bundle" }>;
type Flags = Effect.Effect<string[], WriteError>;

const none = <Answer>(effect: Effect.Effect<Answer, WriteError>): Flags => Effect.as(effect, []);

// -----
// The order's prices as the server would work them out now, to tell whether the
// device sold on data it had not downloaded yet.
// -----
const currentSale = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  body: { readonly skuId: string; readonly serviceTime?: string | undefined },
) =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const order = yield* dbQuery(() => lockOrder(tx, tenantId, storeId, orderId));
    if (order === null) return yield* new NotFound();
    const customer = yield* customerOf(tx, terminal, order);
    const sale = yield* saleOf(deps, tx, terminal, order, customer, body);
    const data = yield* dbQuery(() => loadPriceData(tx, tenantId, storeId));
    return { sale, data };
  });

const addLine = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  command: Pick<LineCommand, "orderId" | "body">,
): Flags =>
  Effect.gen(function* () {
    const { orderId, body } = command;
    const { standardPrice, unitPrice, priceRowId, modifiers, ...line } = body;
    const open = priceRowId === null ? { price: unitPrice } : undefined;
    const sent = { ...line, ...open, modifiers: modifiers.map(({ choiceId }) => ({ choiceId })) };
    const shown = new Map(modifiers.map(({ choiceId, ...price }) => [choiceId, price]));
    const device = { price: { standardPrice, unitPrice, priceRowId }, modifiers: shown, flags: new Array<string>() };
    const added = yield* addOrderLineSvc(deps, tx, terminal, staff, orderId, sent, device);
    const flags = [...device.flags, ...(added.orderId === orderId ? [] : ["LINKED_ORDER"])];
    const { sale, data } = yield* currentSale(deps, tx, terminal, orderId, body);
    const differs = added.modifiers.concat(priceRowId === null ? [] : [{ ...added, choiceId: "", priceRowId }]);
    const changed = differs.some((part) => {
      const now = resolvePrice({ ...sale, skuId: parseId<"Sku">(part.skuId) }, data);
      if ("refused" in now) return now.refused !== "sku_archived";
      return now.unitPrice !== part.unitPrice || now.standardPrice !== part.standardPrice;
    });
    return changed ? [...flags, "PRICE_NOT_SYNCED"] : flags;
  });

const sellBundle = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  { orderId, body }: BundleCommand,
): Flags =>
  Effect.gen(function* () {
    const device = new Array<string>();
    const sold = yield* sellBundleSvc(deps, tx, terminal, staff, orderId, { ...body, flags: device });
    const linked = sold.lines.some((line) => line.orderId !== orderId) ? ["LINKED_ORDER"] : [];
    const flags = [...new Set(device), ...linked];
    const { sale, data } = yield* currentSale(deps, tx, terminal, orderId, body);
    const now = resolveBundle(sale, data);
    const total = "refused" in now ? null : now.lines.reduce((sum, line) => sum + line.amount, 0) * body.quantity;
    const archived = "refused" in now && now.refused === "sku_archived";
    return total === sold.total || archived ? flags : [...flags, "PRICE_NOT_SYNCED"];
  });

// -----
// One queued command, applied by the same service that serves it online.
// -----
const applyPosCommand = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  command: PosSyncCommand,
): Flags => {
  const { commandId } = command;
  switch (command.type) {
    case "shift.open":
      return none(openShiftSvc(deps, tx, terminal, staff, command.body));
    case "shift.close": {
      const body = { ...command.body, commandId, status: "closed" as const };
      return none(closeShiftSvc(deps, tx, terminal, staff, command.shiftId, body));
    }
    case "customer.add":
      return none(quickAddCustomerSvc(tx, staff, { ...command.body, commandId }));
    case "order_group.create":
      return none(createOrderGroupSvc(tx, terminal, command.body));
    case "order.open":
      return none(openOrderSvc(deps, tx, terminal, staff, command.body));
    case "order.add_line":
      return addLine(deps, tx, terminal, staff, command);
    case "order.sell_bundle":
      return sellBundle(deps, tx, terminal, staff, command);
    case "order.void": {
      const body = { ...command.body, commandId, status: "void" as const };
      return none(voidOrderSvc(deps, tx, terminal, staff, command.orderId, body));
    }
    case "order.void_line": {
      const body = { ...command.body, commandId, status: "void" as const };
      return none(voidOrderLineSvc(deps, tx, terminal, staff, command.orderId, command.lineId, body));
    }
    case "order.split_line": {
      const body = { ...command.body, commandId };
      return none(splitOrderLineSvc(deps, tx, terminal, command.orderId, command.lineId, body));
    }
    case "order.move_line": {
      const body = { ...command.body, commandId };
      return none(moveOrderLineSvc(tx, terminal, command.orderId, command.lineId, body));
    }
    case "payment.record":
      return recordQueuedPaymentSvc(deps, tx, terminal, staff, command);
  }
};

// -----
// A module's action types start with its name. The route's schema holds only
// these and the POS's own.
// -----
const isPosCommand = (command: QueuedCommand, owner: ApiModule | undefined): command is PosSyncCommand =>
  owner === undefined;

// -----
// The sync route needs no module, so each command checks the one it belongs to
// and is refused by itself. Customers are the core's, so a queued quick add
// needs none, as the till's own route.
// -----
const moduleOf = (command: QueuedCommand, owner: ApiModule | undefined) => {
  if (command.type === "customer.add") return null;
  return owner?.manifest.name ?? POS_MANIFEST.name;
};

export const applyCommandSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  command: QueuedCommand,
): Effect.Effect<string[], WriteError> =>
  Effect.gen(function* () {
    const owner = deps.modules.find((module) => command.type.startsWith(`${module.manifest.name}.`));
    const needed = moduleOf(command, owner);
    if (needed !== null && !(yield* onModules(tx, terminal.tenantId)).includes(needed)) {
      return yield* new Refused({ status: 403, code: "MODULE_OFF", message: MODULE_OFF_MESSAGE });
    }
    if (isPosCommand(command, owner)) return yield* applyPosCommand(deps, tx, terminal, staff, command);
    const actions = owner?.actions;
    if (actions === undefined) return yield* Effect.die(command.type);
    const sell: SellLine = (orderId, body) => addLine(deps, tx, terminal, staff, { orderId, body });
    return yield* actions.apply({ deps, tx, terminal, staff, sell }, command);
  });
