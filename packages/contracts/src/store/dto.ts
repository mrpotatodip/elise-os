import { z } from "zod";

export const StoreParamSchema = z.object({ storeId: z.uuid() });
export const StoreListItemSchema = z.object({ id: z.uuid(), name: z.string(), timezone: z.string() });
export const StoreSchema = StoreListItemSchema.extend({
  dayCutoffMinutes: z.number().int().min(0).max(1439),
  holidays: z.array(z.object({ date: z.iso.date(), name: z.string() })),
});

export type StoreParam = z.infer<typeof StoreParamSchema>;
export type StoreListItem = z.infer<typeof StoreListItemSchema>;
export type Store = z.infer<typeof StoreSchema>;
