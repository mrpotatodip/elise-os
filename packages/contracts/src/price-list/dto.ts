import { z } from "zod";

export const PriceDaySchema = z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"]);
export const TimeWindowSchema = z.object({
  start: z.number().int().min(0).max(1439),
  end: z.number().int().min(0).max(1439),
});
export const PriceListSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  standard: z.boolean(),
  priority: z.number(),
  active: z.boolean(),
  archived: z.boolean(),
  validFrom: z.iso.date().nullable(),
  validTo: z.iso.date().nullable(),
  days: z.array(PriceDaySchema),
  window: TimeWindowSchema.nullable(),
  storeIds: z.array(z.uuid()).nullable(),
});

const NameSchema = z.string().trim().min(1);
const PrioritySchema = z.int32().min(1);
const DateSchema = z.iso.date().nullable();
const DaysSchema = z.array(PriceDaySchema).min(1);
const WindowSchema = TimeWindowSchema.refine((window) => window.start !== window.end, {
  path: ["end"],
  message: "A window cannot end when it starts",
}).nullable();
const StoreIdsSchema = z.array(z.uuidv7()).min(1).nullable();

export const CreatePriceListBodySchema = z
  .object({
    name: NameSchema,
    priority: PrioritySchema,
    active: z.boolean().default(true),
    validFrom: DateSchema.default(null),
    validTo: DateSchema.default(null),
    days: DaysSchema.default(PriceDaySchema.options),
    window: WindowSchema.default(null),
    storeIds: StoreIdsSchema.default(null),
  })
  .refine((list) => list.validFrom === null || list.validTo === null || list.validFrom <= list.validTo, {
    path: ["validTo"],
    message: "A list cannot end before it starts",
  });
export const UpdatePriceListBodySchema = z
  .object({
    name: NameSchema.optional(),
    priority: PrioritySchema.optional(),
    active: z.boolean().optional(),
    archived: z.boolean().optional(),
    validFrom: DateSchema.optional(),
    validTo: DateSchema.optional(),
    days: DaysSchema.optional(),
    window: WindowSchema.optional(),
    storeIds: StoreIdsSchema.optional(),
  })
  .refine((change) => Object.values(change).some((value) => value !== undefined), {
    message: "Give at least one field to change",
  });
export const PriceListParamSchema = z.object({ priceListId: z.uuidv7() });

export type PriceList = z.infer<typeof PriceListSchema>;
export type UpdatePriceListBody = z.infer<typeof UpdatePriceListBodySchema>;
export type CreatePriceListBody = z.infer<typeof CreatePriceListBodySchema>;
export type PriceDay = z.infer<typeof PriceDaySchema>;
export type TimeWindow = z.infer<typeof TimeWindowSchema>;
export type PriceListParam = z.infer<typeof PriceListParamSchema>;
