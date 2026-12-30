import { z } from "zod";

import { BundlePricingSchema } from "../bundle/index.ts";

// -----
// The terminal's code, then the device's counter, padded to five digits and
// with no other leading zero, so one counter value has one number.
// -----
const OrderNumberSchema = z
  .string()
  .regex(/^[A-Z0-9]{1,8}-(\d{5}|[1-9]\d{5,9})$/u, "An order number is like FD1-00153");

export const OrderParamSchema = z.object({ orderId: z.uuid() });
export const OpenOrderBodySchema = z.strictObject({
  id: z.uuidv7(),
  number: OrderNumberSchema,
  customerId: z.uuidv7().nullable().default(null),
  orderGroupId: z.uuidv7().nullable().default(null),
  channelId: z.uuidv7().optional(),
  externalId: z.string().trim().min(1).max(64).nullable().default(null),
});

export const AddOrderLineBodySchema = z.strictObject({
  id: z.uuidv7(),
  skuId: z.uuidv7(),
  quantity: z.int32().positive(),
  modifiers: z.array(z.strictObject({ choiceId: z.uuidv7() })).default([]),
  priceDataVersion: z.int().nonnegative(),
  serviceTime: z.iso.datetime({ offset: true }).optional(),
  price: z.int().nonnegative().optional(),
  note: z.string().trim().min(1).max(500).optional(),
});

// -----
// A change to an order's state is a command: it carries its own ID, so a resend
// changes nothing, and the order version its sender saw.
// -----
const OrderChangeSchema = z.strictObject({ commandId: z.uuidv7(), version: z.int().positive() });

export const OrderLineParamSchema = OrderParamSchema.extend({ lineId: z.uuid() });
export const VoidReasonSchema = z.string().trim().min(1).max(500);
export const VoidOrderBodySchema = OrderChangeSchema.extend({ status: z.literal("void"), reason: VoidReasonSchema });
export const VoidOrderLineBodySchema = VoidOrderBodySchema;
const SplitSchema = OrderChangeSchema.extend({ newLineId: z.uuidv7() });
export const SplitOrderLineBodySchema = z.union([
  SplitSchema.extend({ quantity: z.int32().positive() }),
  SplitSchema.extend({ amount: z.int().positive() }),
]);
export const MoveOrderLineBodySchema = OrderChangeSchema.extend({ toOrderId: z.uuidv7() });

export const OrderLineSchema = z.object({
  id: z.uuid(),
  orderId: z.uuid(),
  status: z.enum(["active", "void"]),
  voidReason: z.string().nullable(),
  splitFromLineId: z.uuid().nullable(),
  skuId: z.uuid(),
  quantity: z.int(),
  modifiers: z.array(
    z.object({
      choiceId: z.uuid(),
      skuId: z.uuid(),
      taxClassId: z.uuid(),
      standardPrice: z.int(),
      unitPrice: z.int(),
      priceRowId: z.uuid(),
    }),
  ),
  taxClassId: z.uuid(),
  standardPrice: z.int(),
  unitPrice: z.int(),
  priceRowId: z.uuid().nullable(),
  priceDataVersion: z.int(),
  net: z.int(),
  note: z.string().nullable(),
  serviceTime: z.iso.datetime().nullable(),
  postedBy: z.uuid(),
  postedAt: z.iso.datetime(),
  terminalId: z.uuid().nullable().default(null),
  bundle: z
    .object({ id: z.uuid(), skuId: z.uuid(), allOrNothing: z.boolean(), pricing: BundlePricingSchema })
    .nullable(),
});

export const SellBundleBodySchema = z.strictObject({
  id: z.uuidv7(),
  skuId: z.uuidv7(),
  quantity: z.int32().positive(),
  priceDataVersion: z.int().nonnegative(),
  serviceTime: z.iso.datetime({ offset: true }).optional(),
  note: z.string().trim().min(1).max(500).optional(),
  lineIds: z.array(z.uuidv7()).min(1),
});

export const OrderBundleSchema = z.object({
  id: z.uuid(),
  skuId: z.uuid(),
  allOrNothing: z.boolean(),
  total: z.int(),
  lines: z.array(OrderLineSchema),
});

export const OrderSchema = z.object({
  id: z.uuid(),
  number: z.string(),
  status: z.enum(["open", "paid", "void"]),
  version: z.int(),
  customerId: z.uuid().nullable(),
  orderGroupId: z.uuid().nullable(),
  channelId: z.uuid(),
  linkedOrderId: z.uuid().nullable(),
  externalId: z.string().nullable().default(null),
  type: z.string().nullable().default(null),
  openedBy: z.uuid(),
  openedAt: z.iso.datetime(),
  total: z.int(),
  lines: z.array(OrderLineSchema),
});

export const MovedOrderLineSchema = z.object({ from: OrderSchema, to: OrderSchema });

export const CreateOrderGroupBodySchema = z.strictObject({
  id: z.uuidv7(),
  name: z.string().trim().min(1),
  organiserId: z.uuidv7().nullable().default(null),
});
export const OrderGroupSchema = z.object({ id: z.uuid(), name: z.string(), organiserId: z.uuid().nullable() });

export type CreateOrderGroupBody = z.infer<typeof CreateOrderGroupBodySchema>;
export type OrderGroup = z.infer<typeof OrderGroupSchema>;
export type OrderParam = z.infer<typeof OrderParamSchema>;
export type OpenOrderBody = z.infer<typeof OpenOrderBodySchema>;
export type AddOrderLineBody = z.infer<typeof AddOrderLineBodySchema>;
export type OrderLine = z.infer<typeof OrderLineSchema>;
export type Order = z.infer<typeof OrderSchema>;
export type SellBundleBody = z.infer<typeof SellBundleBodySchema>;
export type OrderBundle = z.infer<typeof OrderBundleSchema>;
export type MovedOrderLine = z.infer<typeof MovedOrderLineSchema>;
export type OrderLineParam = z.infer<typeof OrderLineParamSchema>;
export type VoidOrderBody = z.infer<typeof VoidOrderBodySchema>;
export type VoidOrderLineBody = z.infer<typeof VoidOrderLineBodySchema>;
export type SplitOrderLineBody = z.infer<typeof SplitOrderLineBodySchema>;
export type MoveOrderLineBody = z.infer<typeof MoveOrderLineBodySchema>;
