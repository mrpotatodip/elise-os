import { z } from "zod";

import { BundlePricingSchema } from "../bundle/index.ts";
import { QuickAddCustomerBodySchema } from "../customer/index.ts";
import {
  CreateOrderGroupBodySchema,
  OpenOrderBodySchema,
  SellBundleBodySchema,
  AddOrderLineBodySchema,
  VoidReasonSchema,
} from "../order/index.ts";
import { CreatePaymentBodySchema } from "../payment/index.ts";
import { OpenShiftBodySchema } from "../shift/index.ts";
import { syncEnvelope } from "./envelope.ts";

export const RESOLVED_SYNC_ACTIONS_LIMIT = 50;

const amount = () => z.int().nonnegative();

// -----
// Offline, the price the device showed stands: a queued line carries its own
// snapshot, which the server keeps and never works out again.
// -----
const snapshot = { standardPrice: amount(), unitPrice: amount(), priceRowId: z.uuidv7() };

export const SyncLineBodySchema = AddOrderLineBodySchema.omit({ price: true, modifiers: true }).extend({
  ...snapshot,
  priceRowId: z.uuidv7().nullable(),
  modifiers: z.array(z.strictObject({ choiceId: z.uuidv7(), ...snapshot })).default([]),
});

const SyncBundleBodySchema = SellBundleBodySchema.omit({ lineIds: true }).extend({
  lines: z
    .array(
      z.strictObject({
        id: z.uuidv7(),
        skuId: z.uuidv7(),
        quantity: z.int32().positive(),
        ...snapshot,
        pricing: BundlePricingSchema,
        net: amount(),
      }),
    )
    .min(1),
});

const version = z.int().positive();
const onOrder = { ...syncEnvelope, orderId: z.uuidv7() };
const onLine = { ...onOrder, lineId: z.uuidv7() };
const splitFields = { version, newLineId: z.uuidv7() };

// -----
// The POS's own queued commands. A module's are added by the builder below.
// -----
export const POS_SYNC_COMMANDS = [
  z.strictObject({ ...syncEnvelope, type: z.literal("shift.open"), body: OpenShiftBodySchema }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("shift.close"),
    shiftId: z.uuidv7(),
    body: z.strictObject({ countedCash: amount(), reason: z.string().trim().min(1).max(500) }),
  }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("customer.add"),
    body: QuickAddCustomerBodySchema.omit({ commandId: true }),
  }),
  z.strictObject({ ...syncEnvelope, type: z.literal("order_group.create"), body: CreateOrderGroupBodySchema }),
  z.strictObject({ ...syncEnvelope, type: z.literal("order.open"), body: OpenOrderBodySchema }),
  z.strictObject({ ...onOrder, type: z.literal("order.add_line"), body: SyncLineBodySchema }),
  z.strictObject({ ...onOrder, type: z.literal("order.sell_bundle"), body: SyncBundleBodySchema }),
  z.strictObject({
    ...onOrder,
    type: z.literal("order.void"),
    body: z.strictObject({ version, reason: VoidReasonSchema }),
  }),
  z.strictObject({
    ...onLine,
    type: z.literal("order.void_line"),
    body: z.strictObject({ version, reason: VoidReasonSchema }),
  }),
  z.strictObject({
    ...onLine,
    type: z.literal("order.split_line"),
    body: z.union([
      z.strictObject({ ...splitFields, quantity: z.int32().positive() }),
      z.strictObject({ ...splitFields, amount: z.int().positive() }),
    ]),
  }),
  z.strictObject({
    ...onLine,
    type: z.literal("order.move_line"),
    body: z.strictObject({ version, toOrderId: z.uuidv7() }),
  }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("payment.record"),
    shiftId: z.uuidv7(),
    body: CreatePaymentBodySchema,
  }),
] as const;

type ActionSchema = z.ZodObject<typeof syncEnvelope & { type: z.ZodLiteral<string> }, z.core.$strict>;

export const syncCommandSchema = <const Commands extends readonly ActionSchema[]>(moduleCommands: Commands) =>
  z.discriminatedUnion("type", [...POS_SYNC_COMMANDS, ...moduleCommands]);

// -----
// `heldPriceVersion` is the price data version of the terminal copy the device
// has saved, so a download that never arrived does not count.
// -----
export const syncBodySchema = <Command extends z.ZodType>(command: Command) =>
  z.strictObject({
    heldPriceVersion: z.int().nonnegative().optional(),
    commands: z.array(command).max(200),
  });

export const SyncResultSchema = z.object({
  commandId: z.uuid(),
  outcome: z.enum(["sent", "refused"]),
  code: z.string().nullable(),
  flags: z.array(z.string()),
});
export const SyncAnswerSchema = z.array(SyncResultSchema);

export const SyncActionSchema = SyncResultSchema.extend({
  type: z.string(),
  staffId: z.uuid(),
  staffName: z.string().nullable(),
  terminalId: z.uuid(),
  terminalCode: z.string(),
  resolution: z.object({ note: z.string(), resolvedByName: z.string(), resolvedAt: z.iso.datetime() }).nullable(),
  occurredAt: z.iso.datetime(),
  receivedAt: z.iso.datetime(),
  command: z.record(z.string(), z.json()),
});
export const SyncActionListSchema = z.array(SyncActionSchema);

export const SyncStoreParamSchema = z.object({ storeId: z.uuid() });
export const SyncActionQuerySchema = z.object({ status: z.enum(["open", "resolved"]).default("open") });
export const SyncActionParamSchema = z.object({ commandId: z.uuid() });
export const ResolveSyncActionBodySchema = z.strictObject({
  status: z.literal("resolved"),
  note: z.string().trim().min(1).max(500),
});
export const ResolvedSyncActionSchema = z.object({
  commandId: z.uuid(),
  status: z.literal("resolved"),
  note: z.string(),
  resolvedBy: z.uuid(),
  resolvedAt: z.iso.datetime(),
});

export type ModuleSyncCommandValidator = ActionSchema;
export type PosSyncCommand = z.infer<(typeof POS_SYNC_COMMANDS)[number]>;
// -----
// What every queued command holds, whichever module it belongs to.
// -----
export type QueuedCommand = z.infer<z.ZodObject<typeof syncEnvelope & { type: z.ZodString }>>;
export type SyncLineBody = z.infer<typeof SyncLineBodySchema>;
export type SyncResult = z.infer<typeof SyncResultSchema>;
export type SyncAction = z.infer<typeof SyncActionSchema>;
export type ResolveSyncActionBody = z.infer<typeof ResolveSyncActionBodySchema>;
export type ResolvedSyncAction = z.infer<typeof ResolvedSyncActionSchema>;
export type SyncAnswer = z.infer<typeof SyncAnswerSchema>;
export type SyncActionList = z.infer<typeof SyncActionListSchema>;
export type SyncStoreParam = z.infer<typeof SyncStoreParamSchema>;
export type SyncActionParam = z.infer<typeof SyncActionParamSchema>;
export type SyncActionQuery = z.infer<typeof SyncActionQuerySchema>;
