# 0003: A platform core, with the POS as the first module

**Status:** accepted, 2026-12-30.

## Decision

The project is elise-os, a platform that grows by modules, not only a POS. `packages/pos-core` is split:

- `@repo/core` (`packages/core`): tenants, stores, terminals, staff, roles, customers, the audit log, money (`MinorUnits`, `splitByWeights()`) and the module registry.
- `@repo/pos` (`packages/pos`): catalogue, prices, orders, payments, discounts, store credit, corrections, shifts, receipts and reports. Its design is `docs/design/pos-design.md`.
- Later modules (golf, bookings, inventory) are packages that build on the core and, where they need it, on other modules.

Lint builds each package's import boundary from its `package.json`: a package imports only the `@repo` packages it lists, and only by name. The money and determinism rules apply to the core and every module. Layering: `docs/design/platform.md`.

## Why

- **The owner wants more than a POS.** Tenants, staff and customers are needed by every module, so they cannot live inside the POS.
- **It is cheapest now.** Only one small function existed when the split was made.
- **The dependency direction lives in one place.** Each `package.json` states what a package builds on, pnpm already reads it, and lint enforces it, so a new module needs no new lint rule.

## Options not taken

- **Keep `@repo/pos-core` holding everything and split later.** The move grows with every table and import added.
- **Rename only, to `@repo/core`.** It keeps POS entities in the core, which the core rule forbids (a core that names business concepts).
