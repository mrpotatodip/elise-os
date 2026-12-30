import { z } from "zod";

export const StoreParamSchema = z.object({ storeId: z.uuid() });
export const StoreListItemSchema = z.object({ id: z.uuid(), name: z.string(), timezone: z.string() });
export const HolidaySchema = z.object({ date: z.iso.date(), name: z.string() });
export const StoreSchema = StoreListItemSchema.extend({
  dayCutoffMinutes: z.number().int().min(0).max(1439),
  holidays: z.array(HolidaySchema),
});
export const HolidayParamSchema = z.object({ storeId: z.uuidv7(), date: z.iso.date() });
export const SetHolidayBodySchema = z.object({ name: z.string().trim().min(1) });

export type StoreParam = z.infer<typeof StoreParamSchema>;
export type StoreListItem = z.infer<typeof StoreListItemSchema>;
export type Store = z.infer<typeof StoreSchema>;
export type Holiday = z.infer<typeof HolidaySchema>;
export type HolidayParam = z.infer<typeof HolidayParamSchema>;
export type SetHolidayBody = z.infer<typeof SetHolidayBodySchema>;
