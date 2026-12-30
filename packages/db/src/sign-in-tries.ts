import { eq, lte, sql } from "drizzle-orm";

import type { Db } from "./database.ts";
import { platformSignInTries } from "./schema/index.ts";
import { withAuth } from "./with-auth.ts";

const TRIES_ALLOWED = 5;
const WINDOW_MS = 15 * 60 * 1000;

// -----
// Counts this try before the password is checked, in its own transaction, so
// tries sent at once cannot share a count (ADR 0026). Says whether the try is
// within the limit.
// -----
export function countSignInTry<Database extends Db>(db: Database, email: string, at: Date) {
  return withAuth(db, null, async (tx) => {
    await tx.delete(platformSignInTries).where(lte(platformSignInTries.since, new Date(at.getTime() - WINDOW_MS)));
    const [counted] = await tx
      .insert(platformSignInTries)
      .values({ email: email.toLowerCase(), tries: 1, since: at })
      .onConflictDoUpdate({
        target: platformSignInTries.email,
        set: { tries: sql`${platformSignInTries.tries} + 1` },
      })
      .returning({ tries: platformSignInTries.tries });
    if (counted === undefined) throw new Error("Counting a sign-in try returned no row");
    return counted.tries <= TRIES_ALLOWED;
  });
}

export function clearSignInTries<Database extends Db>(db: Database, email: string) {
  return withAuth(db, null, async (tx) => {
    await tx.delete(platformSignInTries).where(eq(platformSignInTries.email, email.toLowerCase()));
  });
}
