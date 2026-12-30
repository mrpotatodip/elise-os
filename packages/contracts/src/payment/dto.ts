import { z } from "zod";

// -----
// A device never sends a `deposit`: sync records one for money it cannot
// allocate.
// -----
export const PaymentKindSchema = z.enum(["sale", "paid_in", "payout", "deposit"]);
export const AllocationKindSchema = z.enum(["charge", "tip"]);

const AllocationSchema = z.object({ orderId: z.uuid(), kind: AllocationKindSchema, amount: z.int() });

// -----
// `version` is the order's, as the device last saw it: paying is a state change,
// refused when the order has moved on.
// -----
const NewAllocationSchema = z.strictObject({
  orderId: z.uuidv7(),
  kind: AllocationKindSchema,
  amount: z.int().positive(),
  version: z.int().positive(),
});

const paymentFields = {
  id: z.uuidv7(),
  tenderTypeId: z.uuidv7(),
  reference: z.string().trim().min(1).max(100).optional(),
};

const cashMovementFields = {
  ...paymentFields,
  reason: z.string().trim().min(1).max(500),
  payeeCategory: z.string().trim().min(1).max(100),
};

// -----
// An amount is signed by the way the money moves: a sale and a paid in bring it
// in, a payout takes it out.
// -----
export const CreatePaymentBodySchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...paymentFields,
    kind: z.literal("sale"),
    amount: z.int().positive(),
    tendered: z.int().positive().optional(),
    allocations: z.array(NewAllocationSchema).max(100),
  }),
  z.strictObject({ ...cashMovementFields, kind: z.literal("paid_in"), amount: z.int().positive() }),
  z.strictObject({ ...cashMovementFields, kind: z.literal("payout"), amount: z.int().negative() }),
]);

export const PaymentSchema = z.object({
  id: z.uuid(),
  kind: PaymentKindSchema,
  tenderTypeId: z.uuid(),
  amount: z.int(),
  tendered: z.int().nullable(),
  change: z.int().nullable(),
  reference: z.string().nullable(),
  reason: z.string().nullable(),
  payeeCategory: z.string().nullable(),
  shiftId: z.uuid(),
  enteredBy: z.uuid(),
  occurredAt: z.iso.datetime(),
  allocations: z.array(AllocationSchema),
  orders: z.array(
    z.object({
      id: z.uuid(),
      status: z.enum(["open", "paid", "void"]),
      version: z.int(),
      total: z.int(),
      paid: z.int(),
    }),
  ),
});

export type PaymentKind = z.infer<typeof PaymentKindSchema>;
export type CreatePaymentBody = z.infer<typeof CreatePaymentBodySchema>;
export type Payment = z.infer<typeof PaymentSchema>;
export type AllocationKind = z.infer<typeof AllocationKindSchema>;
