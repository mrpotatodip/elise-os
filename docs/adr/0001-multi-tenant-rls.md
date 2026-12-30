# 0001: One database, tenant isolation by row-level security

**Status:** accepted, 2026-12-30. Nothing is built yet.

## Decision

All tenants share one PostgreSQL database and one schema. Every row of business data carries `tenant_id`. Isolation is enforced by forced row-level security policies on a transaction-local setting, `app.tenant_id`, for an app role that cannot bypass them. Code also filters by tenant; RLS is the second check. Details: `docs/design/multi-tenancy.md`.

## Why

- **A forgotten filter cannot leak.** A POS holds payments, customer details and ID numbers for discounts. One missed `where tenant_id = ...` in code would show one business another's sales. With RLS the query returns nothing instead.
- **One migration for everyone.** A schema or a database per tenant multiplies every migration and every connection pool by the number of tenants.
- **It is proven here.** ts-elise-lab runs the same pattern on Neon with pooled connections (its ADR 0027), with tests that fail when a table has no policy.
- **The money rules move into the database too.** The app role gets no `update` or `delete` on payments, allocations and ledgers, so "a paid record is never edited" (core-and-modules 3.1) holds even if code tries.

## Costs

- Every request that serves a tenant must run in one transaction, because the setting is transaction-local. Long work is split into short transactions.
- Code that runs before a tenant is known needs a separate role, and each use must be listed and reviewed.
- Policies add a little to every query; the `tenant_id`-first indexes and the `(select current_setting(...))` form keep it to one index condition.
- A query result cache keyed on query text must stay off.

## Options not taken

- **A schema per tenant.** Isolation by `search_path` is easy to get wrong in a pool, and migrations run once per tenant.
- **A database per tenant.** The strongest isolation, but the most cost and operations. Kept as the way out for one large tenant, which `tenant_id` on every row makes a copy.
- **Filtering in code only.** One mistake leaks data, and nothing catches it.
