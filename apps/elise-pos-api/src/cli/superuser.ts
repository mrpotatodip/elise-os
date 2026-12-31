import { parseArgs } from "node:util";

import { onConnection, setSuperuser } from "@repo/db";
import { z } from "zod";

import { SuperuserArgsSchema } from "./superuser-args.ts";

// -----
// Grants or revokes superuser for one login (ADR 0038). No route does either.
// It connects as a member of elise_platform.
// -----
const EnvSchema = z.object({ PLATFORM_DATABASE_URL: z.string().min(1) });

const { values, positionals } = parseArgs({ allowPositionals: true, options: { email: { type: "string" } } });
const { action, email } = SuperuserArgsSchema.parse({ ...values, action: positionals[0] });
const env = EnvSchema.parse(process.env);

const found = await onConnection(env.PLATFORM_DATABASE_URL, (db) => setSuperuser(db, email, action === "grant"));
if (!found) throw new Error("No login has that email");

process.stdout.write(`${action === "grant" ? "Granted" : "Revoked"} superuser for ${email}\n`);
