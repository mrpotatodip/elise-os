import type { Id } from "@repo/core";

import type { Db, Tx } from "./database.ts";
import { platformAccounts, platformLogins } from "./schema/index.ts";
import { withAuth } from "./with-auth.ts";

export type NewLogin = {
  readonly id: Id<"Login">;
  readonly accountId: Id<"Account">;
  readonly email: string;
  readonly passwordHash: string;
};

export async function insertLogin(tx: Tx, name: string, login: NewLogin): Promise<Id<"Login"> | null> {
  const [created] = await tx
    .insert(platformLogins)
    .values({ id: login.id, name, email: login.email.toLowerCase() })
    .onConflictDoNothing({ target: platformLogins.email })
    .returning({ id: platformLogins.id });
  if (created === undefined) return null;
  await tx.insert(platformAccounts).values({
    id: login.accountId,
    userId: login.id,
    accountId: login.id,
    providerId: "credential",
    password: login.passwordHash,
  });
  return login.id;
}

export function createLogin<Database extends Db>(db: Database, name: string, login: NewLogin) {
  return withAuth(db, null, (tx) => insertLogin(tx, name, login));
}
