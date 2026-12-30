# Platform: the core and its modules

elise-os is a business platform that grows by modules. The core holds what every module shares. Each module adds one area of the business and can build on lower modules. Everything is multi-tenant (`docs/design/multi-tenancy.md`).

## 1. Layers

```
apps/            elise-os-<thing>: API, dashboard, terminal app. Supply the clock, IDs, I/O
  ↓ use
modules          @repo/pos, later @repo/golf, @repo/bookings, @repo/inventory ...
  ↓ build on
@repo/core       tenants, stores, staff, customers, audit, money, module registry
```

A package depends only on packages below it, and lists each one in its `package.json`; lint refuses any other import (`docs/standards/core-and-modules.md` 2.1). Golf depends on the core and the POS; the POS never depends on golf.

## 2. What the core holds

| Area | Entities |
|---|---|
| Tenancy | `tenant`, `store`, `terminal`, `tenant_modules` (which modules are on) |
| People | `person` (a login, platform-wide), `staff` (a membership in one tenant: role, stores), `role` (a set of permissions; each module adds its own permissions) |
| Customers | `customer`, customer group, contact, tax ID numbers |
| Audit | the append-only `audit_log` (who, when, before and after), written by the database |
| Money | `MinorUnits`, `splitByWeights()`, currency per store |
| Modules | the registry: each module's name, its permissions, the screens it adds, the extension points it offers and uses |
| Time and IDs | types for the time and IDs the app passes in |

## 3. Modules

| Module | Package | Builds on | Status |
|---|---|---|---|
| POS | `@repo/pos` | core | Designed (`docs/design/pos-design.md`); no code yet |
| Golf | `@repo/golf` | core, POS | Mapped in the POS design, section 5 |
| Bookings | `@repo/bookings` | core | Not designed. Tee sheet, tables, appointments: the "resource kind" extension point may move here from the POS |
| Inventory | `@repo/inventory` | core | Not designed. Stock is optional inside the POS until then |
| Accounts receivable | `@repo/ar` | core, POS | Not designed. Member accounts and statements may move here from the POS |

A module:
- Has its own tables, each with `tenant_id` and both policies, and references core tables, never the other way round.
- Adds its own permissions to roles, and its own screens.
- Offers extension points for modules above it, as the POS does for golf.
- Is turned on per tenant in `tenant_modules`; the API refuses its routes for a tenant that has it off.

## 4. Open questions

- **Customer accounts and store credit** sit in the POS design today. If invoicing or bookings need them too, they move to the core or to their own module. Decide when the second module that needs them is designed.
- **Resources** (tee slots, tables, chairs) are a POS extension point today. A bookings module would own them, with the POS reading bookings.
