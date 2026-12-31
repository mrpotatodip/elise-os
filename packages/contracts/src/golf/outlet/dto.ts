import { z } from "zod";

export const OutletSchema = z.object({ id: z.uuid(), name: z.string() });
export const OutletTerminalSchema = z.object({ id: z.uuid(), code: z.string(), outletId: z.uuid().nullable() });
export const StoreOutletsSchema = z.object({
  outlets: z.array(OutletSchema),
  terminals: z.array(OutletTerminalSchema),
});
export const OutletQuerySchema = z.object({ storeId: z.uuid() });
export const CreateOutletBodySchema = z.strictObject({
  id: z.uuidv7(),
  storeId: z.uuid(),
  name: z.string().trim().min(1).max(64),
});
export const SetTerminalOutletBodySchema = z.strictObject({ outletId: z.uuid().nullable() });
export const TerminalOutletSchema = z.object({ terminalId: z.uuid(), outletId: z.uuid().nullable() });

export type Outlet = z.infer<typeof OutletSchema>;
export type OutletTerminal = z.infer<typeof OutletTerminalSchema>;
export type StoreOutlets = z.infer<typeof StoreOutletsSchema>;
export type OutletQuery = z.infer<typeof OutletQuerySchema>;
export type CreateOutletBody = z.infer<typeof CreateOutletBodySchema>;
export type SetTerminalOutletBody = z.infer<typeof SetTerminalOutletBodySchema>;
export type TerminalOutlet = z.infer<typeof TerminalOutletSchema>;
