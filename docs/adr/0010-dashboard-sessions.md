# 0010: A dashboard session picks a tenant, and every tenant request is one transaction

**Status:** accepted, 2026-12-30.

## Decision

- **Logins are platform data.** better-auth's user, session and account are `platform_logins`, `platform_sessions` and `platform_accounts`. `elise_app` has no grant on them. Sign-up is off: a login is made by the create-tenant command, and later by an invite.
- **The session holds the picked tenant and nothing else about it.** `PUT /me/tenant` records a tenant on the session only if the login is active staff there; any other ID answers "not found". No later request names a tenant.
- **The staff role is read on every request,** inside the tenant transaction. One middleware opens it, reads the staff role of the session's login, sets `app.staff_id` and `app.store_ids` from it, and runs the rest of the request inside it. Ending a role, or changing its stores, takes effect on the next request. A failed request rolls back.
- **A staff role with no store list reaches every store of the tenant.** An empty list is refused.
- **`elise_auth` reads memberships through row policies, not by bypassing them.** `party_persons`, `party_staff` and `tenants` have a select policy for `elise_auth` that shows only the rows of the login in `app.login_id`, and it is granted only the columns the tenant list needs.
- **A permission role is a set of permissions,** `access_roles`, one list of names per role. The platform core's permissions are `party.view_ids` and `staff.manage`; modules add their own.
- **The database writes the audit log.** A trigger on the audited table adds the row in the same transaction, with `app.staff_id` and `app.terminal_id`. A table is audited by attaching that trigger in its migration; `party_staff` and `access_roles` are the first.
- **A module's routes are refused while the module is off** (`tenant_modules`), before the handler runs.

Every module needs these: they are how a request reaches any module's data.

## Why

- **One place reads the tenant.** A route cannot take a tenant from the client by mistake, because it never looks one up: it gets a transaction that is already scoped.
- **Reading the role per request costs one query** and means no stale permission lives in a session.
- **A policy keyed by the login keeps `elise_auth` narrow.** A `BYPASSRLS` role or a `security definer` function would read every tenant's staff; a mistake here reads one login's rows.
- **A trigger cannot be forgotten by a query.**

## Costs

- A tenant request holds its transaction until the handler ends. Slow outside calls must not run inside a tenant route.
- A tenant request makes two connections: one for the session on `elise_auth`, one for the work on `elise_app`.
- `elise_app` can insert into `audit_log`, as `docs/design/multi-tenancy.md` section 3 grants, so code could add a row of its own. It can never change or remove one.

## Options not taken

- **A tenant header or path segment, checked on each request.** It puts the tenant in client input, which every route must then check.
- **The staff role copied into the session.** An ended role would keep working until the session expired.
- **A login per tenant.** A person at two businesses would keep two sign-ins (ADR 0007).
