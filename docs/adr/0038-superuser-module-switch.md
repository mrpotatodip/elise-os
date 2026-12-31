# 0038: A superuser switches modules from the dashboard

**Status:** accepted and built, 2026-12-31. Amends ADR 0036, where only a developer command switched a module.

## Decision

A superuser switches a tenant's modules on a Modules screen of the dashboard. The `switch-module` command stays.

- **Superuser:** a right of a login, kept in `platform_superusers`. It is not a permission role of any tenant. Only a developer command (`superuser grant` or `revoke`, by email) writes it. `elise_app` has no grant on the table; `elise_auth` reads it.
- **Routes:** `GET /platform/tenants` lists every tenant with the modules that are on and its permission role names. `PUT /platform/tenants/:tenantId/modules/:module` switches one. Anyone but a superuser gets `NOT_FOUND`, signed in or not. The right is read on each request, so a revoke applies at once.
- **Connection:** the routes use a third connection, as `elise_platform`, which bypasses row-level security. No tenant route uses it. With the connection not configured, the routes answer `NOT_FOUND` and `GET /me` says no login is a superuser.
- **Tenant from the path:** the switch route takes a tenant ID from the request, against tenancy 2.3. The caller is not limited to tenants where they are staff. The superuser right is the check.
- **Same rules:** the route runs the command's switch-on and switch-off. A refusal by a rule answers 409 `SWITCH_REFUSED` with the command's words and writes nothing.
- **Audit:** `audit_log.superuser_login_id` names the superuser on each row a dashboard switch writes. The command leaves it null.
- **Sign-in:** the dashboard's email and password. There is no second factor.

## Why

Switching needed a terminal, a database connection string, the tenant's ID and the exact role name, and nothing showed which tenants had which modules.

## Costs

- One stolen superuser password can switch modules for any tenant.
- The API Worker holds a connection that bypasses row-level security, where before only developer commands did. Each use is on the reviewed list.
- A superuser must be active staff of at least one tenant to get into the dashboard.

## Options not taken

- **A permission of a tenant role.** A tenant could give it to its own staff, and it reaches other tenants.
- **Granting it from the dashboard.** A stolen superuser password could then add more superusers.
- **A separate app or sign-in.** More to deploy and secure for one screen.
