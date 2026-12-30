# Platform: the core and its modules

elise-os is a business platform that grows by modules. The core holds what every module shares. Each module adds one area of the business and can build on lower modules. Everything is multi-tenant (`docs/design/multi-tenancy.md`).

## 1. Layers

```
apps/elise-pos-api  the POS API: Hono on Workers, Effect 4, better-auth. Supplies the clock, IDs and I/O
apps/elise-os-web   TanStack Start on Workers: dashboard and the offline-first terminal
  ↓ use
@repo/contracts     Zod shapes shared by API and web
@repo/db            Drizzle schema, migrations, the tenant transaction helper (Neon, Hyperdrive)
  ↓ use
modules             @repo/pos, later @repo/golf, @repo/bookings, @repo/inventory ...
  ↓ build on
@repo/core          tenants, stores, parties (customers, staff), audit, money, module registry
```

The stack is ts-elise-lab's (ADR 0004). A package depends only on packages below it, and lists each one in its `package.json`; lint refuses any other import (`docs/standards/core-and-modules.md` 2.1). Golf depends on the core and the POS; the POS never depends on golf. The core and modules hold rules and types with no I/O; `@repo/db` and the apps do the I/O.

## 2. What the core holds

| Area | Entities |
|---|---|
| Tenancy | `tenant`, `store` (with its holiday calendar), `terminal`, `tenant_modules` (which modules are on) |
| Parties (ADR 0007) | `party` (a person or organisation, tenant-owned) with `party_person` and `party_organisation`; its contacts, addresses and tax ID numbers; `party_relationship` (contact for, works for, dependant of; modules add kinds) |
| Party roles | `customer` (customer group), `staff` (a person's membership: role, stores, staff PIN, offline PIN); modules add roles, such as golf's caddie |
| Access | `login` (a dashboard sign-in, platform-wide, not a party; a person party links to at most one), `role` (a set of permissions; each module adds its own permissions) |
| Audit | the append-only `audit_log` (who, when, before and after), written by the database |
| Money | `MinorUnits`, `splitByWeights()`, one currency per tenant (ADR 0006) |
| Modules | the registry: each module's name, its permissions, the screens it adds, the extension points it offers and uses |
| Time and IDs | types for the time and IDs the app passes in |

## 3. Modules

| Module | Package | Builds on | Status |
|---|---|---|---|
| POS | `@repo/pos` | core | Designed (`docs/design/pos-design.md`); no code yet |
| Golf | `@repo/golf` | core, POS | Mapped in the POS design, section 5 |
| Bookings | `@repo/bookings` | core | Not designed. Tee sheet, tables, appointments: the "resource kind" extension point may move here from the POS |
| Inventory | `@repo/inventory` | core | Not designed. Stock is optional inside the POS until then |
| Accounts receivable | `@repo/ar` | core, POS | Not designed. House accounts and statements may move here from the POS |

A module:
- Has its own tables, each with `tenant_id` and both policies, and references core tables, never the other way round.
- Adds its own permissions to roles, and its own screens.
- Offers extension points for modules above it, as the POS does for golf.
- Is turned on per tenant in `tenant_modules`; the API refuses its routes for a tenant that has it off.

## 4. Open questions

- **Where a module's tables are defined:** all in `@repo/db`, or each module's schema in its own package with `@repo/db` collecting them. Decide with the first migration.
- **One API or one per module:** the first API is `apps/elise-pos-api`. When the second module needs routes, decide whether it gets its own Worker (and how sign-in and the tenant are shared between them) or the POS API grows into the platform API.
- **Card terminals and receipt printers from a tablet browser** (ADR 0004, Costs). Decide before building receipts.
- **House accounts and store credit** sit in the POS design today. If invoicing or bookings need them too, they move to the core or to their own module. Decide when the second module that needs them is designed.
- **Resources** (tee slots, tables, chairs) are a POS extension point today. A bookings module would own them, with the POS reading bookings.
