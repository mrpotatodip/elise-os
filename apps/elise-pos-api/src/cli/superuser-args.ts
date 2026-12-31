import { z } from "zod";

export const SuperuserArgsSchema = z.object({ action: z.enum(["grant", "revoke"]), email: z.email() });
