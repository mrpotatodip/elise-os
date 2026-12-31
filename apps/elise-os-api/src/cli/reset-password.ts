import { parseArgs } from "node:util";

import { onConnection, resetPassword } from "@repo/db";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";

// -----
// Sets a login's password and signs it out everywhere (ADR 0026). It connects
// as a member of elise_platform. The two secrets come from the environment, as
// in create-tenant.
// -----
const EnvSchema = z.object({ PLATFORM_DATABASE_URL: z.string().min(1), NEW_PASSWORD: z.string().min(12) });

const ArgsSchema = z.object({ email: z.email() });

const { values } = parseArgs({ options: { email: { type: "string" } } });
const { email } = ArgsSchema.parse(values);
const env = EnvSchema.parse(process.env);
const passwordHash = await hashPassword(env.NEW_PASSWORD);

const found = await onConnection(env.PLATFORM_DATABASE_URL, (db) => resetPassword(db, email, passwordHash));
if (!found) throw new Error("No login has that email");

process.stdout.write("Password reset\n");
