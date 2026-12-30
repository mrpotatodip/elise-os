type RoleUse = { readonly uses: number; readonly reason: string };

// -----
// The reviewed list of tenancy 2.4. A file that reaches a database role, or
// reaches one more often, fails role-uses.test.ts until it is listed here with
// its reason. elise_auth has no use yet.
// -----
export const ROLE_USES: ReadonlyMap<string, RoleUse> = new Map([
  [
    "packages/db/src/create-tenant.ts",
    {
      uses: 1,
      reason: "elise_platform: a new tenant has no tenant setting yet, so the platform inserts it and its first store",
    },
  ],
  ["packages/db/src/with-platform.ts", { uses: 1, reason: "Opens the elise_platform transaction the others use" }],
  [
    "packages/db/src/with-tenant.ts",
    { uses: 1, reason: "elise_app: the one tenant transaction, which makes the tenant settings (tenancy 2.1)" },
  ],
]);
