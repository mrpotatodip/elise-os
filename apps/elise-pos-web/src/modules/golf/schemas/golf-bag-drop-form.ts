import { z } from "zod";

const ClubCountSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d?$/u, "Count the clubs: 1 to 99");

export const BagDropFormSchema = z.object({
  bagTag: z.string().trim().min(1, "Type the bag tag").max(64, "At most 64 characters"),
  clubs: ClubCountSchema,
});

export const BagReleaseFormSchema = z.object({ clubs: ClubCountSchema });
