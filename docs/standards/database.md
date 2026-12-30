# Database

**Status:** ported from ts-elise-lab on 2026-12-30 (ADR 0004). The table groups below are elise-lab's; elise-os names tables by module instead (`core_`, `pos_`, `golf_`, plus `platform_`), and tenancy rules are in `docs/standards/tenancy.md`. Rewrite this file when `packages/db` lands, then remove it from `SKIPPED_DOCS` in `scripts/check-standards.mjs`.

## 1. Database: Tables and migrations

- **[House]** A table name starts with its group: `party_`, `tenant_`, `scan_`, `platform_`, `access_`, `auth_`, `chat_bot_`, `chef_` (Chef's own tables: an owner Party and no `tenant_id`, ADR 0033); `parties`, `tenants` and `scans` are the group roots. `pnpm --filter @repo/db-elise check` fails on any other name.
- **[House]** A foreign key to `parties` allows any Party type; a foreign key to `party_persons` or `party_organizations` names the type on purpose.
- **[House]** A catalogue of kinds is a `*_master_*` table with a `key`, not a Postgres enum.
- **[House]** Apply a migration only after `pnpm --filter @repo/db-elise db:rehearse` passes, and only with the owner's approval.
