# Tenancy

**Covers:** every table, query, migration and database connection, in the core and in every module. Design: `docs/design/multi-tenancy.md`. Decision: `docs/adr/0001-multi-tenant-rls.md`.

| # | Section |
|---|---|
| 1 | [Tenancy: Tables](#1-tenancy-tables) |
| 2 | [Tenancy: Queries and connections](#2-tenancy-queries-and-connections) |
| 3 | [Tenancy: Tests and review](#3-tenancy-tests-and-review) |

---

## 1. Tenancy: Tables

**1.1 `[House]` Every table of business data has `tenant_id uuid not null`,** with `(tenant_id, id)` unique and an index that starts with `tenant_id` for each lookup path.

**1.2 `[House]` Foreign keys include the tenant:** `(tenant_id, order_id) references orders (tenant_id, id)`. Never a foreign key on `id` alone between tenant tables.

**1.3 `[House]` The migration that creates a tenant table also enables and forces RLS on it and adds its `tenant_isolation` policy.** A table with `store_id` also gets the restrictive `store_scope` policy. Never in a later migration.

**1.4 `[House]` Append-only tables get `select` and `insert` only for `elise_app`.** No table gets `delete` for `elise_app`.

**1.5 `[House]` Shared data with no tenant lives in a `platform_` table,** at most read-only to `elise_app`. Logins, sessions and accounts give it no grant at all. Never a tenant table with a null `tenant_id`.

**1.6 `[House]` Uniqueness is per tenant.** A unique index on a business key (an order number, a SKU code, a card number, a command ID) starts with `tenant_id`.

---

## 2. Tenancy: Queries and connections

**2.1 `[House]` A request that serves a tenant runs inside the one tenant transaction helper,** which sets `app.tenant_id` (and the store, staff and terminal settings) with `set_config(..., true)`. Nothing else opens a `elise_app` connection. Never set a setting for the whole session.

**2.2 `[House]` Queries still filter by `tenant_id`.** RLS is the second check. The one exception is a superuser's list of every tenant with its modules and permission role names, which reads all tenants by design (ADR 0038).

**2.3 `[House]` The tenant comes from the credential, never from the request body or a header the client chooses.** A session holds the tenant its login picked and was checked for (ADR 0010), a device token names a terminal, an invite token names an invite; the server reads the tenant from that row. The one exception is a superuser's module switch, which names the tenant in its path (ADR 0038).

**2.4 `[House]` `elise_auth` and `elise_platform` are for the cases the design lists only.** A new use is added to the reviewed list (`role-uses.ts`) with its reason, in the same change. A cross-tenant job loops over tenants and runs each tenant's work on `elise_app`. A superuser's list of every tenant is not such a job: it is one read across tenants on `elise_platform` (ADR 0038).

**2.5 `[House]` No query result cache keyed on query text.**

**2.6 `[House]` A "not found" for another tenant's ID.** A route never says that a row exists in another tenant.

---

## 3. Tenancy: Tests and review

**3.1 `[House]` The isolation tests in the design (section 8) run in `pnpm check` and gate every merge.** A new table fails them until it has its policies.

**3.2 `[House]` A new route that serves a tenant ships with its cross-tenant case.**

**3.3 `[House]` Reviewers flag** a tenant table with no `tenant_id` foreign keys, a policy added in a later migration, a grant of `update` or `delete` on an append-only table, a setting made for the session, and a tenant read from client input.
