# Core and modules

**Covers:** `packages/core` (`@repo/core`) and every module under `packages/`: the POS (`packages/pos`), golf (`packages/golf`), and later bookings and the rest. Section 2.6 and section 5 also cover each module's folders in `@repo/contracts`, `@repo/db` and the apps. The layering is in `docs/design/platform.md`; the POS design is `docs/design/pos-design.md`.

| # | Section |
|---|---|
| 1 | [Core and modules: Money, time and IDs](#1-core-and-modules-money-time-and-ids) |
| 2 | [Core and modules: The boundary](#2-core-and-modules-the-boundary) |
| 3 | [Core and modules: Records](#3-core-and-modules-records) |
| 4 | [Core and modules: Changing the core or a module's public API](#4-core-and-modules-changing-the-core-or-a-modules-public-api) |
| 5 | [Core and modules: Adding a module](#5-core-and-modules-adding-a-module) |

---

## 1. Core and modules: Money, time and IDs

**1.1 `[Lint]` Money is integer minor units** (`domain/no-float-money`). An amount is a whole number of centavos (`MinorUnits` from `@repo/core`). A rate is whole basis points: 12% VAT is `1200`. No decimal literal, no `parseFloat`, no `toFixed`. Parse a typed amount into minor units at the edge, and format it only in the UI.

**1.2 `[House]` Every split gives the remainder to the last share.** Use `splitByWeights()` from `@repo/core` for bundle prices, partial credits and split bills, so the shares always add up to the total. Don't write a second rounding routine.

**1.3 `[House]` Round once, in the order the design gives.** For the POS: price × quantity, then discounts, then service charge, then tax, each rounded half up once (`docs/design/pos-design.md`, section 2, Orders).

**1.4 `[Lint]` The core and modules never read the clock or a random source** (`domain/no-ambient-time-or-randomness`). No `Date.now()`, `new Date()` with no arguments, `Math.random()` or `crypto.randomUUID()`. The app passes the time and the IDs in, so an offline replay and a test give the same result.

**1.5 `[House]` Every command carries a client-generated ID.** Handling the same command twice must change nothing the second time.

---

## 2. Core and modules: The boundary

**2.1 `[Lint]` A package imports only the `@repo` packages its `package.json` lists** (`no-restricted-imports`, built per package in `oxlint.config.ts`). The core lists none, so it imports no module. The POS lists the core. Golf lists the core and the POS. A package imports its own files by relative path, never by its own name. To depend on another module, add it to `dependencies`; a reviewer checks that the direction makes sense (4.2).

**2.2 `[Lint]` Import a package from its name only,** never a file inside it (`@repo/core`, not `@repo/core/src/money.ts`). What a package does not export, others cannot use.

**2.3 `[House]` The core never names a business concept.** No order, payment, round, tee, table or stylist in core code, types, tables or messages. The core holds what every module shares: tenants, stores, parties and their roles (customers, staff), permission roles, the audit log, money and the module registry.

**2.4 `[House]` A module changes another module's behaviour only through that module's extension points.** Golf extends the POS through the POS extension points (`docs/design/pos-design.md`, section 4), never by reaching into its tables or code.

**2.5 `[House]` No cycles.** If two modules need each other, the shared part moves down: into the lower module, or into the core if every module needs it.

**2.6 `[Lint]` Shared code and a lower module never import a higher module** (`domain/module-boundary`). A module's code is its package, its `<name>/` folder in `@repo/contracts` and `@repo/db`, and its `modules/<name>/` folder in an app. All other code is shared and belongs with the POS. The rule refuses an import of the package or a folder, and of a name that the `@repo/contracts` or `@repo/db` barrel takes from a folder. It reads the modules from the dependencies of `@repo/modules` and what each needs from its own `package.json`, so a new module needs no new rule. These may name a module:

- The wiring files: `packages/modules/src/index.ts`, `packages/contracts/src/wiring/index.ts`, `packages/db/src/module-wiring.ts` and each app's `src/wiring.ts` (ADR 0036).
- The barrels of `@repo/contracts`, `@repo/db` and its schema, which only re-export.
- A route file under an app's `src/routes`, which imports a module's barrel to show its screen.
- Tests.

---

## 3. Core and modules: Records

**3.1 `[House]` Money records are never edited or deleted,** in any module. A correction is a new record linked to the one it corrects: a credit order, a refund payment, a correction pair, a ledger adjustment.

**3.2 `[House]` A sale saves what it was sold at:** the unit price, the price row used, the discount, the tax class and the VAT. A report never recomputes a past sale from current prices.

**3.3 `[House]` A closed period is never changed** (a shift, a day). A later correction shows as a note on its report.

**3.4 `[House]` Every invariant in a design gets a test** when the code for it lands: an order is paid only when its allocations equal its total, a credit balance never goes below zero, a refund never exceeds what was paid.

---

## 4. Core and modules: Changing the core or a module's public API

**4.1 `[House]` A change that adds an entity, an invariant or an extension point to the core or to a module needs an ADR** in `docs/adr/`. For the core, it says which modules need it, so the core does not grow one module's rules.

**4.2 `[House]` Reviewers check** every core diff against 2.3, and every new entry in a package's `dependencies` against 2.1 and 2.5.

---

## 5. Core and modules: Adding a module

**5.1 `[House]` A module is added in these places.** No shared or POS file changes beyond the wiring files, the barrels and the lists named here. The wiring files fail the typecheck while an entry is missing.

1. An ADR (4.1).
2. `packages/<name>`: the module's manifest (name, the modules it needs, its permissions and their labels) and its rules. `package.json` lists `@repo/core` and each module it needs.
3. `@repo/modules`: the dependency, and the manifest in `MODULES`.
4. `@repo/db`: its tables and queries in `src/<name>/`, re-exported by the two barrels; its setup and unfinished work in `src/module-wiring.ts`; a migration (database 1.3), which also lets `tenant_modules` store the name and gives `elise_platform` the grants that its unfinished work and setup need; its table prefix in `table-names.test.ts`.
   Each package that imports the module's package, such as `@repo/db` or an app, lists it in its own `package.json`.
5. `@repo/contracts`: its schemas in `src/<name>/`, re-exported by the barrel; its sync actions and terminal copy part in `src/wiring/index.ts`.
6. The API: `src/modules/<name>/`, and its routes, sync actions, line hooks, terminal copy part and payment check in `src/wiring.ts`.
7. The web apps: `src/modules/<name>/` and `src/wiring.ts` in each, the terminal part in `apps/elise-pos-web` and the dashboard part, with a route file for each screen, in `apps/elise-os-web`.

The server extension points and the terminal's are in `docs/adr/0036-module-registry.md`.
