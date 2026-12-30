import { z } from "zod";

export const ChannelSchema = z.object({ id: z.uuid(), key: z.string(), name: z.string() });
export const CreateChannelBodySchema = z.object({ key: z.string().trim().min(1), name: z.string().trim().min(1) });

export type Channel = z.infer<typeof ChannelSchema>;
export type CreateChannelBody = z.infer<typeof CreateChannelBodySchema>;
