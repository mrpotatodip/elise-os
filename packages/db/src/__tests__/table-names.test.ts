import { getTableName, isTable } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import * as schema from "../schema/index.ts";

const GROUPS = ["tenant_", "party_", "platform_", "access_", "pos_", "golf_"];
const ROOTS = new Set(["tenants", "parties", "audit_log"]);

describe("table names", () => {
  it("start with their group", () => {
    const names = Object.values(schema)
      .filter((value) => isTable(value))
      .map((table) => getTableName(table));
    const strays = names.filter((name) => !ROOTS.has(name) && !GROUPS.some((group) => name.startsWith(group)));
    expect(strays).toEqual([]);
    expect(names.length).toBeGreaterThan(0);
  });
});
