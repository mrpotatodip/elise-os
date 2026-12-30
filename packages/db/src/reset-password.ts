import { and, eq, sql } from "drizzle-orm";

import type { Db } from "./database.ts";
import { platformAccounts, platformLogins, platformSessions, platformSignInTries } from "./schema/index.ts";
import { withPlatform } from "./with-platform.ts";

export function resetPassword<Database extends Db>(db: Database, email: string, passwordHash: string) {
  const address = email.toLowerCase();
  return withPlatform(db, async (tx) => {
    const [login] = await tx
      .select({ id: platformLogins.id })
      .from(platformLogins)
      .where(eq(platformLogins.email, address));
    if (login === undefined) return false;
    await tx
      .update(platformAccounts)
      .set({ password: passwordHash, updatedAt: sql`now()` })
      .where(and(eq(platformAccounts.userId, login.id), eq(platformAccounts.providerId, "credential")));
    await tx.delete(platformSessions).where(eq(platformSessions.userId, login.id));
    await tx.delete(platformSignInTries).where(eq(platformSignInTries.email, address));
    return true;
  });
}
