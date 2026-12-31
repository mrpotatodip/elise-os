# Coding Standards

Reviewers read [General](docs/standards/general.md) and the scope files that match the change. Agents writing code read them first too.

## Scopes

| Scope | Applies to |
|---|---|
| [General](docs/standards/general.md) | All code in every app and package, whether a person or an agent wrote it: lint, comments, tests, branches and formatting |
| [Core and modules](docs/standards/core-and-modules.md) | `packages/core` and every module (`packages/pos` and later ones): the import boundary, money, records that are never edited, time and IDs |
| [Tenancy](docs/standards/tenancy.md) | Every table, query, migration and database connection: `tenant_id`, row-level security, database roles, isolation tests |
| [Hono JS](docs/standards/hono.md) | Route code in the APIs (`apps/elise-pos-api`) |
| [React](docs/standards/react.md) | The web apps (`apps/elise-os-web`, `apps/elise-pos-web`) on TanStack Start, Router, Query and Form |
| [Worker frontend](docs/standards/worker-frontend.md) | The web apps on Workers, and the terminal installed: bindings, credentials and sessions, the service worker |
| [Contracts](docs/standards/contracts.md) | `packages/contracts`: Zod schemas shared by the API and the web app |
| [Shared packages](docs/standards/shared-packages.md) | Other `packages/*` libraries with runtime code that apps import |
| [Effect](docs/standards/effect.md) | Code written with Effect 4: effects, typed errors, the runner |
| [Database](docs/standards/database.md) | `packages/db`: table names, schema and migrations |
| [Env](docs/standards/env.md) | `.env.schema` files and the env vars a project reads |

Each scope is its own file under `docs/standards/` with one top-level `#` heading, and every section heading inside it starts with the scope name ("General:", "Core and modules:"). Add a new scope as its own file and a row in this table. Don't mix its rules into another scope.

The stack scopes (Hono JS to Env) are ported from ts-elise-lab (ADR 0004). One that still names elise-lab's files says so at the top. Fit a file to this repo when the first code in its scope lands, and remove it from `SKIPPED_DOCS` in the same change.

A rule that names a file or a function names one that exists. `scripts/check-standards.mjs` runs in `pnpm check` and the pre-commit hook: it fails on a backticked file name or path that matches no tracked file, and on a backticked call that no source file contains. When you rename or delete code a rule names, fix the rule in the same change. A name that is only an example goes on the script's `EXAMPLES` list.

## Rule tags

Every rule starts with a tag saying where it comes from:

- **`[Lint]`**: a lint rule enforces it. The rule name follows.
- **`[House]`**: a convention of this codebase that needs judgment, so a reviewer checks it.
