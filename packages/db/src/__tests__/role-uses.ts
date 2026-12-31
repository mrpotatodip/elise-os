type RoleUse = { readonly uses: number; readonly reason: string };

// -----
// The reviewed list of tenancy 2.4. A file that reaches a database role, or
// reaches one more often, fails role-uses.test.ts until it is listed here with
// its reason. A function's own definition counts as one use.
// -----
export const ROLE_USES: ReadonlyMap<string, RoleUse> = new Map([
  [
    "packages/db/src/create-tenant.ts",
    {
      uses: 2,
      reason:
        "elise_platform: a new tenant has no tenant setting yet, so the platform inserts it, its first store and its first manager",
    },
  ],
  [
    "packages/db/src/switch-module.ts",
    {
      uses: 5,
      reason:
        "elise_platform: a developer command or a superuser switches a module for one tenant, and only the platform writes tenant_modules (ADR 0036, 0038). Switching off also reads that tenant's unfinished work. A superuser's switch records their login for the audit log",
    },
  ],
  [
    "apps/elise-pos-api/src/modules/platform/handlers/switch-svc.ts",
    { uses: 2, reason: "elise_platform: a superuser switches one module of the tenant in the path (ADR 0038)" },
  ],
  [
    "apps/elise-pos-api/src/modules/platform/handlers/tenant-modules-svc.ts",
    { uses: 1, reason: "elise_platform: a superuser lists every tenant with its modules and roles (ADR 0038)" },
  ],
  [
    "packages/db/src/superusers.ts",
    {
      uses: 5,
      reason:
        "elise_platform: the superuser command grants and revokes by email, and a superuser lists every tenant with its modules and roles. elise_auth: a request reads the right of its login before any tenant is picked (ADR 0038)",
    },
  ],
  [
    "packages/db/src/reset-password.ts",
    { uses: 2, reason: "elise_platform: a locked-out login has no session to act through (ADR 0026)" },
  ],
  [
    "packages/db/src/sign-in-tries.ts",
    { uses: 2, reason: "elise_auth: a sign-in try is counted before any tenant or login is known (ADR 0026)" },
  ],
  ["packages/db/src/with-platform.ts", { uses: 2, reason: "Opens the elise_platform transaction the others use" }],
  ["packages/db/src/with-auth.ts", { uses: 3, reason: "Opens the elise_auth transaction the others use" }],
  [
    "packages/db/src/staff-tenants.ts",
    { uses: 2, reason: "elise_auth: lists a login's tenants and records the one its session picked" },
  ],
  [
    "packages/db/src/with-tenant.ts",
    { uses: 1, reason: "elise_app: the one tenant transaction, which makes the tenant settings (tenancy 2.1)" },
  ],
  [
    "packages/db/src/invites.ts",
    {
      uses: 2,
      reason:
        "elise_auth: an invite token names its tenant before any tenant is known, and only that invite's row is read",
    },
  ],
  [
    "packages/db/src/logins.ts",
    {
      uses: 1,
      reason: "elise_auth: an accepted invite makes the login of a person with none, while sign-up stays off",
    },
  ],
  [
    "packages/db/src/terminals.ts",
    {
      uses: 4,
      reason:
        "elise_auth: a pairing code or a device credential names its tenant before any tenant is known, and only that terminal's row is read",
    },
  ],
  ["packages/db/src/connect.ts", { uses: 6, reason: "Opens a connection; the connection string picks the role" }],
  [
    "apps/elise-pos-api/src/lib/app-deps.ts",
    {
      uses: 20,
      reason:
        "The API's connections: HYPERDRIVE as elise_app, HYPERDRIVE_AUTH for elise_auth, and HYPERDRIVE_PLATFORM for elise_platform, which only the superuser's platform routes use (ADR 0038)",
    },
  ],
  ["apps/elise-pos-api/src/lib/auth.ts", { uses: 1, reason: "elise_auth: better-auth runs before a tenant is known" }],
  ["apps/elise-pos-api/src/lib/find-session.ts", { uses: 1, reason: "elise_auth: session lookup" }],
  [
    "apps/elise-pos-api/src/modules/auth/handlers/forward-to-auth-svc.ts",
    { uses: 1, reason: "elise_auth: sign-in and sign-out" },
  ],
  [
    "apps/elise-pos-api/src/cli/create-tenant.ts",
    { uses: 2, reason: "elise_platform: the operator's create-tenant command" },
  ],
  [
    "apps/elise-pos-api/src/cli/switch-module.ts",
    { uses: 3, reason: "elise_platform: the operator's switch-module command" },
  ],
  [
    "apps/elise-pos-api/src/cli/superuser.ts",
    { uses: 2, reason: "elise_platform: the developer's superuser command, the only way to grant or revoke the right" },
  ],
  [
    "apps/elise-pos-api/src/cli/reset-password.ts",
    { uses: 2, reason: "elise_platform: the operator's reset-password command" },
  ],
]);
