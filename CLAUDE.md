# CLAUDE.md

elise-os: a pnpm workspace for a multi-tenant business platform that grows by modules. The POS is the first module; golf builds on it, for the first customer, a golf club. Never name that club, its address or its people in a tracked file: the repo is public. `AGENTS.md` links to this file.

## Map

- `packages/core` (`@repo/core`): the platform core: tenants, stores, parties (customers, staff; ADR 0007), audit, money, the module registry. It never names a business concept and imports no other package
- `packages/db` (`@repo/db`): every table (ADR 0008), the migrations, `withTenant`, `createTenant` and the queries that map rows to core and module types. Tests run on pglite as `elise_app`, including the tenant isolation tests
- `packages/contracts` (`@repo/contracts`): the Zod 4.4.3 shapes of the API's routes
- `packages/pos` (`@repo/pos`): the POS module, built on the core. Today: the catalogue and price types, `resolvePrice`, `resolveBundle` and the setup checks (ADR 0009). Later modules go in `packages/<module>` (`@repo/golf`, `@repo/bookings`); apps go in `apps/elise-<area>-<thing>`, unscoped, like elise-lab (`os` for the platform, `pos` for the till)
- `packages/modules` (`@repo/modules`): the list of every module with its dependencies and permissions (ADR 0036). No routes, screens or tables
- `packages/oxlint-anti-slop`, `packages/oxlint-effect`: generic lint rules, ported from ts-elise-lab
- `packages/oxlint-domain`: rules for the core and every module (integer money, no clock or random source)
- `apps/elise-os-api`: the API for every module, a Hono Worker with Effect 4: dashboard sign-in (better-auth), the tenant request pipeline (ADR 0010) and the envelope for every answer. Setup and `create-tenant` are in its `README.md`. The stack is ts-elise-lab's: `docs/adr/0004-stack-from-elise-lab.md`
- `apps/elise-os-web`: the dashboard, TanStack Start on Workers, at the root of `os.eliselab.com`. Setup is in its `README.md`
- `apps/elise-pos-web`: the terminal, TanStack Start on Workers: installed, offline-first, with staff PIN sign-in (ADR 0040). Setup is in its `README.md`
- `packages/web` (`@repo/web`): what the two web apps share (no components, ADR 0041). Each calls the API through its own `/api` over a service binding (React 3)
- `docs/standards/`: the coding standards, one file per scope (`CODING_STANDARDS.md`)
- `GLOSSARY.md`: the domain terms, one word per thing; use them in code, docs and UI
- `docs/design/platform.md`: the layers, what the core holds, the module list; decision in `docs/adr/0003-platform-core-and-modules.md`
- `docs/design/pos-design.md`: the POS module design, its extension points and how golf maps onto them
- `docs/design/dashboard.md`: the dashboard's first release: screens, permissions, API routes and build order
- `docs/design/multi-tenancy.md`: tenants, stores, database roles and row-level security; decision in `docs/adr/0001-multi-tenant-rls.md`
- `docs/design/golf.md`: the golf module's first release, the passport; ADR 0024 and 0025
- `docs/design/golf-pos-design-v5.md`: the earlier golf-specific design
- The photo of the club's paper passport is kept outside git, in `local/` (ignored)
- `docs/adr/`: every ADR
- `.claude/skills` and `.agents/skills`: links into `.skills-store`, which holds every skill copied from ts-elise-lab (sources and hashes in `skills.config.json` and `skills-lock.json`). Some still name EliseLAB tools: dev-audit, implement-spec and its variants, land, release-runner, spec-audit, uiux-audit, chrome-review, comment-audit; fit one to this repo before using it

## Commands

```bash
pnpm install
pnpm check          # format, lint, standards, typecheck and tests; the pre-commit hook and CI run the same
pnpm format         # oxfmt rewrites TS, TSX, JS, MJS and CSS (root `.oxfmtrc.json`)
pnpm lint           # oxlint on apps and packages (root `oxlint.config.ts`)
pnpm env:check apps/elise-os-api  # local env values against the project's `.env.schema` (`docs/standards/env.md`)
```

## Rules

- Read `CODING_STANDARDS.md` and the scope file under `docs/standards/` before writing code in that scope.
- Lint before docs: a rule a tool can check goes in `oxlint.config.ts`. Never disable a rule with a directive, and never commit with `--no-verify`.
- The core and every module: money is integer minor units, time and IDs are passed in, paid records are never edited. A package imports only the `@repo` packages its `package.json` lists, by name only (lint builds this from each `package.json`). A change that adds an entity, invariant or extension point needs an ADR.
- Multi-tenant: every business-data table has `tenant_id` and forced row-level security; requests run as `elise_app` in one transaction with `app.tenant_id` set; the tenant comes from the credential, never from client input (`docs/standards/tenancy.md`).
- Branch names: `<project>/<type>/<description>`, such as `pos/feat/split-payment`. PR work goes in a worktree under `.claude/worktrees/`.
- Edit existing files with the Edit tool, never a scripted rewrite; the edit hook refuses `sed -i`, redirects and inline scripts on tracked files, and lints and formats each file you write.
- The secret-read hook refuses printing `.env*` and `.dev.vars*` files.
- Tax, senior and PWD discount and BIR receipt rules wait on the club's accountant.
- Reference app (read only): the club's current staging app. Its URL is in `NOTES.local.md`, which git ignores; never put the URL, its logins or its data in a tracked file. Do not create data there unless asked.
