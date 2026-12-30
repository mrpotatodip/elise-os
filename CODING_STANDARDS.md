# Coding Standards

Reviewers read [General](docs/standards/general.md) and the scope files that match the change. Agents writing code read them first too.

## Scopes

| Scope | Applies to |
|---|---|
| [General](docs/standards/general.md) | All code in every app and package, whether a person or an agent wrote it: lint, comments, tests, branches and formatting |
| [Core and modules](docs/standards/core-and-modules.md) | `packages/core` and every module (`packages/pos` and later ones): the import boundary, money, records that are never edited, time and IDs |
| [Tenancy](docs/standards/tenancy.md) | Every table, query, migration and database connection: `tenant_id`, row-level security, database roles, isolation tests |

Each scope is its own file under `docs/standards/` with one top-level `#` heading, and every section heading inside it starts with the scope name ("General:", "Core and modules:"). Add a new scope as its own file and a row in this table. Don't mix its rules into another scope.

Scopes still to add, when the first app of that kind lands: the API framework, the frontend framework, the database tooling (migrations, naming) and env vars. `ts-elise-lab/docs/standards/` holds tested versions for Hono, React on TanStack Start, Effect, contracts, the database and env; copy the one that matches and fit it to this repo.

A rule that names a file or a function names one that exists. `scripts/check-standards.mjs` runs in `pnpm check` and the pre-commit hook: it fails on a backticked file name or path that matches no tracked file, and on a backticked call that no source file contains. When you rename or delete code a rule names, fix the rule in the same change. A name that is only an example goes on the script's `EXAMPLES` list.

## Rule tags

Every rule starts with a tag saying where it comes from:

- **`[Lint]`**: a lint rule enforces it. The rule name follows.
- **`[House]`**: a convention of this codebase that needs judgment, so a reviewer checks it.
