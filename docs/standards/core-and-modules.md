# Core and modules

**Covers:** `packages/core` (`@repo/core`) and every module under `packages/`: the POS (`packages/pos`), and later golf, bookings and the rest. The layering is in `docs/design/platform.md`; the POS design is `docs/design/pos-design.md`.

| # | Section |
|---|---|
| 1 | [Core and modules: Money, time and IDs](#1-core-and-modules-money-time-and-ids) |
| 2 | [Core and modules: The boundary](#2-core-and-modules-the-boundary) |
| 3 | [Core and modules: Records](#3-core-and-modules-records) |
| 4 | [Core and modules: Changing the core or a module's public API](#4-core-and-modules-changing-the-core-or-a-modules-public-api) |

---

## 1. Core and modules: Money, time and IDs

**1.1 `[Lint]` Money is integer minor units** (`domain/no-float-money`). An amount is a whole number of centavos (`MinorUnits` from `@repo/core`). A rate is whole basis points: 12% VAT is `1200`. No decimal literal, no `parseFloat`, no `toFixed`. Parse a typed amount into minor units at the edge, and format it only in the UI.

**1.2 `[House]` Every split gives the remainder to the last share.** Use `splitByWeights()` from `@repo/core` for bundle prices, partial credits and split bills, so the shares always add up to the total. Don't write a second rounding routine.

**1.3 `[House]` Round once, in the order the design gives.** For the POS: price × quantity, then discounts, then service charge, then tax, each rounded half up once (`docs/design/pos-design.md`, section 2, Orders).

**1.4 `[Lint]` The core and modules never read the clock or a random source** (`domain/no-ambient-time-or-randomness`). No `Date.now()`, `new Date()` with no arguments, `Math.random()` or `crypto.randomUUID()`. The app passes the time and the IDs in, so an offline replay and a test give the same result.

**1.5 `[House]` Every command carries a client-generated ID.** Handling the same command twice must change nothing the second time.

---

## 2. Core and modules: The boundary

**2.1 `[Lint]` A package imports only the `@repo` packages its `package.json` lists** (`no-restricted-imports`, built per package in `oxlint.config.ts`). The core lists none, so it imports no module. The POS lists the core. Golf will list the core and the POS. A package imports its own files by relative path, never by its own name. To depend on another module, add it to `dependencies`; a reviewer checks that the direction makes sense (4.2).

**2.2 `[Lint]` Import a package from its name only,** never a file inside it (`@repo/core`, not `@repo/core/src/money.ts`). What a package does not export, others cannot use.

**2.3 `[House]` The core never names a business concept.** No order, payment, round, tee, table or stylist in core code, types, tables or messages. The core holds what every module shares: tenants, stores, parties and their roles (customers, staff), permission roles, the audit log, money and the module registry.

**2.4 `[House]` A module changes another module's behaviour only through that module's extension points.** Golf extends the POS through the POS extension points (`docs/design/pos-design.md`, section 4), never by reaching into its tables or code.

**2.5 `[House]` No cycles.** If two modules need each other, the shared part moves down: into the lower module, or into the core if every module needs it.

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
