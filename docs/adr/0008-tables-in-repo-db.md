# 0008: Every table is defined in `@repo/db`

**Status:** accepted, 2026-12-30. Nothing is built yet.

## Decision

All Drizzle schema, for the platform core and every module, lives in `@repo/db` (`packages/db`), one file per table group. The groups are `tenant_`, `party_`, `platform_` and `access_` for the platform core, `pos_` for the POS and `golf_` for golf, and a table's name starts with its group (`pos_skus`, `pos_price_lists`). The core and the modules stay free of I/O: they export types and rules, and `@repo/db` maps rows to those types. This settles the first open question in `docs/design/platform.md` section 4.

## Why

- **The core and modules hold rules and types with no I/O** (`docs/design/platform.md` section 1). A Drizzle schema in `@repo/pos` would make the POS depend on Drizzle and Postgres, and its tests would need a database.
- **One migration history.** Composite foreign keys cross groups (a `pos_` row references `tenant_stores`), and RLS policies and the isolation tests (`docs/design/multi-tenancy.md` section 8) cover every table at once. One package that sees every table keeps one ordered set of migrations.
- **The group prefix shows ownership without a package boundary.** A reviewer still sees which module a table belongs to, and lint can check the prefix.

## Costs

- `@repo/db` grows with every module, and a module's tables change in a package that is not the module's own.
- `@repo/db` depends on every module whose types it maps to, so it sits above the modules, as the layers in `docs/design/platform.md` section 1 already show.

## Options not taken

- **Each module's schema in its own package, collected by `@repo/db`.** It keeps a module's tables beside its rules, but puts Drizzle into every module and splits one migration history across packages.
- **Table names by module only (`core_`, `pos_`).** The platform core's tables already have their own groups (`tenant_`, `party_`) in ADR 0007 and `docs/design/multi-tenancy.md`.
