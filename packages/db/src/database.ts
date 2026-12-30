import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type * as schema from "./schema/index.ts";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type TxOf<Database extends Db> = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Tx = TxOf<Db>;
