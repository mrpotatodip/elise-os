# Platform: the core and its modules

elise-os is a business platform that grows by modules. The core holds what every module shares. Each module adds one area of the business and can build on other modules. Modules ship with the platform; each is on or off for a tenant (ADR 0036). Everything is multi-tenant (`docs/design/multi-tenancy.md`).

## 1. Layers

```
apps/elise-pos-api  the POS API: Hono on Workers, Effect 4, better-auth. Supplies the clock, IDs and I/O
apps/elise-os-web   TanStack Start on Workers: the dashboard
apps/elise-pos-web  TanStack Start on Workers: the offline-first terminal
  ↓ use
@repo/web           what the two web apps share: API client, money format, basic components
  ↓ use
@repo/contracts     Zod shapes shared by API and web
@repo/db            Drizzle schema, migrations, the tenant transaction helper (Neon, Hyperdrive)
  ↓ use
@repo/modules       the list of every module (ADR 0036)
  ↓ lists
modules             @repo/pos, @repo/golf, later @repo/bookings, @repo/inventory ...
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
| Modules | the shape of a module's manifest: its name, the modules it needs and its permissions (ADR 0036); the list is `@repo/modules` |
| Time and IDs | types for the time and IDs the app passes in |

## 3. Modules

| Module | Package | Builds on | Status |
|---|---|---|---|
| POS | `@repo/pos` | core | In use (`docs/design/pos-design.md`); discounts and documents are not built |
| Golf | `@repo/golf` | core, POS | First release built (`docs/design/golf.md`) |
| Bookings | `@repo/bookings` | core | Not designed. Tee sheet, tables, appointments: the "resource kind" extension point may move here from the POS |
| Inventory | `@repo/inventory` | core | Not designed. Stock is optional inside the POS until then |
| Accounts receivable | `@repo/ar` | core, POS | Not designed. House accounts and statements may move here from the POS |

A module:
- Has its own tables, each with `tenant_id` and both policies, and references core tables, never the other way round.
- Adds its own permissions to roles, and its own screens.
- Offers extension points for modules above it, as the POS does for golf.
- Is turned on per tenant in `tenant_modules`; the API refuses its routes for a tenant that has it off.

### Dependencies

Modules are a flat list, not a tree. Each one names the modules it needs, and there are no cycles:

```
pos        needs nothing
bookings   needs nothing
golf       needs pos, and may later need bookings
```

A tenant can run with no modules, or with bookings and no POS.

### Wiring (ADR 0036)

Shared code and lower modules never name a higher module. Each app, `@repo/contracts` and `@repo/db` have one wiring file that connects them: `packages/db/src/module-wiring.ts`, `packages/contracts/src/wiring/index.ts`, `apps/elise-pos-api/src/wiring.ts`, `apps/elise-os-web/src/wiring.ts` and `apps/elise-pos-web/src/wiring.ts`. Lint refuses an import of a higher module anywhere else (`docs/standards/core-and-modules.md` 2.6, which also says how to add a module). Tenant creation and the switch-on command run each module's setup, and the switch-off command runs its check for unfinished work.

| Where | What a module connects |
|---|---|
| Contracts | Its sync actions and its part of the terminal copy |
| Database | Its setup when switched on, and its check for unfinished work |
| API | Its routes, its handlers for sync actions and the terminal copy, its payment check, and its order line hooks (ADR 0037) |
| Dashboard | Its screens, in its own menu group. The platform core and the POS keep the task groups (Selling, Trading, People, Store) |
| Terminal | Its full screen, its summary line and search on an order, its words for its orders (a line's note, a paid or void order), and its payment check (ADR 0039) |

### Switching a module on or off (ADR 0036)

Only we do this, by a developer command (`switch-module`, in `apps/elise-pos-api/README.md`) or as a superuser on the dashboard's Modules screen (ADR 0038). The audit log records it.

| | Refused when | Then |
|---|---|---|
| On | A module it needs is off, or no permission role is named | The named role receives the module's permissions, and the module's setup runs. Running it again changes nothing |
| Off | A module that is on needs it, or it has unfinished work | Its routes and screens go away. Its data stays |

Unfinished work, listed by the command:
- POS: an open order or an open shift.
- Golf: an open passport, a round that has not ended or a locker key that is out.

The server cannot see actions still queued on an offline terminal. They become refused actions when the terminal syncs.

## 4. Open questions

- **The API's name:** every module shares `apps/elise-pos-api` (ADR 0036). Rename it to `elise-os-api` in its own change.
- **Card terminals and receipt printers from a tablet browser** (ADR 0004, Costs). Decide before building receipts.
- **House accounts and store credit** sit in the POS design today. If invoicing or bookings need them too, they move to the core or to their own module. Decide when the second module that needs them is designed.
- **Resources** (tee slots, tables, chairs) are a POS extension point today. A bookings module would own them, with the POS reading bookings.
