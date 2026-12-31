# Multi-tenancy and row-level security

How one database serves many businesses without one ever seeing another's rows. It assumes PostgreSQL (Neon or any Postgres 15+) behind a connection pool. The ORM is not chosen yet; nothing here depends on one. It reuses the pattern ts-elise-lab runs in production (its ADR 0027) and adds what a POS needs: stores, terminals, offline sync and money tables that are never edited.

## 1. Who owns what

| Level | What it is | Example | Security boundary |
|---|---|---|---|
| Platform | Us. Shared catalogues with no business data | Currencies, tax rule templates, module list | None: read-only to every tenant |
| Tenant | One business that signs up and pays | A golf and country club | **Yes. Enforced by RLS. Fails closed** |
| Store | One location of that business | The club; a second branch later | Permission scope, checked in code and by a restrictive policy |
| Terminal | One device at a store | Front desk 1, Tee House #5 tablet | Credential scope |
| Staff | A person party's membership in one tenant, with a role and the stores it may use. Signs in at a terminal with a staff PIN, and at the dashboard with a login | Cashier at the club | Permission scope |

Rules:
- Every row of business data belongs to exactly one tenant. There is no shared party, product or order across tenants. A golfer at two clubs is two parties, one in each (ADR 0007).
- A login can reach several tenants, through one person party in each. The login is platform data; the party and its staff role are tenant data.
- The tenant is the only hard boundary. Stores, roles and terminals narrow what a member can do inside it.

## 2. Tables

**Tenant-owned tables.** Every core and module table that holds business data has:
- `tenant_id uuid not null`, first in the primary key or with a unique index on `(tenant_id, id)`.
- Foreign keys that include the tenant: `foreign key (tenant_id, order_id) references orders (tenant_id, id)`. A row can never point at another tenant's row, even through a bug in code.
- An index that starts with `tenant_id` for every lookup path.
- `store_id` where the row belongs to a store (orders, shifts, terminals, stock, document series), with the same composite foreign key.

**Platform tables** have no `tenant_id`, a `platform_` name prefix, and are read-only to the app role.

**Tenant setup tables:** `tenants`, `tenant_stores`, `tenant_terminals`, `tenant_modules` (which modules are on: golf, restaurant).

**Party tables** (ADR 0007): `parties`, `party_persons`, `party_organisations`, `party_relationships`, and the role tables `party_customers` and `party_staff` (party, role, store list, staff PIN). They have no `store_id`.

**IDs.** UUIDv7, made by the caller (core-and-modules 1.4), so an offline device can create rows. Uniqueness is per tenant: `unique (tenant_id, command_id)`, `unique (tenant_id, store_id, terminal_id, series, number)`. Human numbers (order no., invoice no., passport no.) are per tenant or per terminal, never global.

## 3. Database roles

| Role | Used by | Rights |
|---|---|---|
| `elise_owner` | Migrations only | Owns every table. Never used by the running app |
| `elise_app` | Every request that serves a tenant | No `BYPASSRLS`, not a table owner. Only the grants below |
| `elise_auth` | Code that runs before a tenant is known (section 5) | Reads logins, sessions, memberships, invites, device credentials and who is a superuser only, and makes the login of an accepted invite (ADR 0011). No grant on business tables |
| `elise_platform` | Cross-tenant jobs with no request, and a superuser's platform routes (section 5) | `BYPASSRLS`. Every use is listed with its reason. Every query of a tenant's data names its tenant, except the superuser's list of all tenants |

Grants to `elise_app`:
- `select, insert, update` on mutable tables: open orders, lines while open, catalogue, prices, customers, settings.
- `select, insert` only on append-only tables: `payments`, `allocations`, `store_credit_movements`, `house_account_ledger`, `stock_movements`, `audit_log`, `document_numbers`, `entitlement_uses`, `tenant_commands`. No `update` or `delete`, so the database itself enforces core-and-modules 3.1.
- No `delete` anywhere. A void or a removal is a status change or a new row.
- `select` on `platform_*` tables.

## 4. Policies

Every tenant-owned table gets the same two things:

```sql
alter table orders enable row level security;
alter table orders force row level security;

create policy tenant_isolation on orders
  using (tenant_id = (select current_setting('app.tenant_id', true))::uuid)
  with check (tenant_id = (select current_setting('app.tenant_id', true))::uuid);
```

- **Fails closed.** With `app.tenant_id` unset, `current_setting(..., true)` is null, the comparison is never true, and the query sees no rows and can insert none.
- **`force`** makes the policy apply to the table owner too, so a mistake in grants does not open a table.
- **`with check`** stops an insert or update from writing another tenant's ID.
- **`(select current_setting(...))`** runs once per query, not once per row, so the planner can use the `tenant_id` index.

**Store scope**, on tables with `store_id`, as a second, restrictive policy:

```sql
create policy store_scope on orders as restrictive
  using (
    (select current_setting('app.store_ids', true)) is null
    or store_id = any ((select current_setting('app.store_ids', true))::uuid[])
  );
```

A terminal session sets `app.store_ids` to its one store; a manager's session may leave it unset to see every store of the tenant. This scope may open with the setting unset, because the store is not the security boundary. The tenant policy above still applies, and it fails closed.

**Closed and paid rows.** A trigger refuses `update` on an order line whose order is `paid` or `void`, and on a shift that is closed. RLS decides whose rows; the trigger decides which rows may still change.

## 5. Connections

**A request that serves a tenant** runs in one transaction on `elise_app`:

```sql
begin;
select set_config('app.tenant_id', $1, true);
select set_config('app.store_ids', $2, true);   -- or left unset
select set_config('app.staff_id', $3, true);
select set_config('app.terminal_id', $4, true);
-- the request's queries
commit;
```

- `true` makes each setting last only until the transaction ends. A pooled connection never carries one tenant's setting into the next request.
- Every request that serves a tenant goes through one helper that opens this transaction. Nothing else opens a `elise_app` connection.
- `app.staff_id` and `app.terminal_id` feed the audit log trigger, so who did what is recorded by the database, not by each query.
- A query cache keyed on query text stays off. Two tenants send the same text, so a cached answer would reach the wrong tenant.
- Queries still filter by `tenant_id` in code. RLS is the second check, not the only one.

**Before a tenant is known** (`elise_auth`):
- Sign-in, session lookup, and listing the tenants a login belongs to.
- A terminal's device credential names a terminal row, and only that row names the tenant and store.
- A staff invite token, a device pairing code.
- Whether the signed-in login is a superuser (`platform_superusers`, ADR 0038).

Listing a login's tenants reads tenant tables with no `app.tenant_id`, so `tenants`, `party_persons` and `party_staff` have a select policy for `elise_auth` that shows only the rows of the login in `app.login_id`, set for the transaction (ADR 0010).

Each resolves the tenant, then the request continues on `elise_app` with the settings above.

**With no request** (`elise_platform`):
- Creating a tenant with its first store: no tenant setting can name a tenant that does not exist yet.
- A payment provider's webhook names an account or reference. The job looks up the tenant first, then switches to `elise_app` for that tenant whenever it can.
- Scheduled jobs that cross tenants: expiring store credit, day-end reminders. Each loops over tenants and runs each tenant's work on `elise_app`, with that tenant's setting. Only the loop itself reads across tenants.

**A superuser's platform routes** (`elise_platform`, ADR 0038) are the one request that runs on this role. `GET /platform/tenants` reads every tenant's name, modules and permission role names. `PUT /platform/tenants/:tenantId/modules/:module` takes the tenant from the path, not from the credential: the superuser right is the check, and everyone else gets "not found". Their connection is separate and optional, and no tenant route uses it. Beside picking a tenant at sign-in and terminal sync, these are the only routes that take such an identifier from the request.

## 6. Offline sync

- A device's local copy holds one tenant and one store only. The sync endpoint runs on `elise_app` with the device's tenant and store, so it cannot send another tenant's rows.
- Queued commands carry their client ID. The server inserts them under `unique (tenant_id, command_id)`, so a replay changes nothing, and two tenants' IDs can never collide.
- A device credential is revoked per terminal. A stolen tablet's queue is refused, and its local copy holds only that store's data. Revoking it also forces a new staff PIN for every staff member whose verifier it held (ADR 0007).
- A terminal numbers its own documents from its own series, online or offline (POS design, section 2, Documents; ADR 0005), stored per tenant.

## 7. Modules

- A module's tables follow every rule above: `tenant_id`, composite foreign keys to core tables, both policies.
- A module is on or off per tenant (`tenant_modules`). The API refuses a module's routes for a tenant that does not have it on. A developer command or a superuser switches one, as `elise_platform` (ADR 0036, 0038).
- A module never gets its own database role or a policy exception.

## 8. How it is checked

These tests come with the first database package, and they gate every merge:

1. **Every table is covered.** A test lists every table with a `tenant_id` column and fails unless RLS is enabled and forced and a `tenant_isolation` policy exists. A table with `tenant_id` and no policy must be on a short reviewed list, with its reason.
2. **Two tenants cannot cross.** As `elise_app` with tenant A set, the test cannot read, update or insert tenant B's rows in any table, and an insert with B's ID is refused.
3. **No setting, no rows.** As `elise_app` with no `app.tenant_id`, every tenant table reads empty and refuses inserts.
4. **Append-only holds.** As `elise_app`, `update` and `delete` on the append-only tables fail, and updating a paid order's line fails.
5. **Every route is cross-tested.** Each route that serves a tenant has a case where tenant A sends tenant B's IDs and gets "not found", never B's data.
6. **Each `elise_auth` and `elise_platform` use is listed** with its reason, and a new use fails the test until a reviewer adds it.

## 9. Left out

- A database or schema per tenant. RLS on one schema is cheaper to run and to migrate. If one tenant later needs its own database (a large chain, a data-residency rule), the `tenant_id` on every row makes the move a copy.
- Cross-tenant reporting for tenants. A franchise with many businesses is one tenant with many stores.
