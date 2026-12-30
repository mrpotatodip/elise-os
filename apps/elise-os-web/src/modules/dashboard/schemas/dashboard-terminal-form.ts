import { CreateTerminalBodySchema } from "@repo/contracts";

export const DashboardTerminalFormSchema = CreateTerminalBodySchema.pick({ code: true });
