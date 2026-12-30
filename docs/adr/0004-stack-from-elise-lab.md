# 0004: The elise-lab stack

**Status:** accepted, 2026-12-30. No app is built yet.

## Decision

elise-os uses the stack ts-elise-lab runs in production:

| Part | Choice |
|---|---|
| Runtime and hosting | Cloudflare Workers (Wrangler) |
| API (`apps/elise-pos-api` first) | Hono with `hono-openapi` and Zod; Effect 4 for services, typed errors and the runner |
| Sign-in | better-auth |
| Database (`packages/db`) | PostgreSQL on Neon; Drizzle ORM 0.45.2 and drizzle-kit; Hyperdrive with query caching off; pglite for tests |
| Shared shapes (`packages/contracts`) | Zod 4.4.3 schemas used by API and frontend |
| Dashboard and terminal (`apps/elise-os-web`) | TanStack Start on Workers: React 19, TanStack Router, Query, Form and Table; Tailwind 4; Base UI; Vite 8 |
| Tests | Vitest 4; pglite with every migration for query and isolation tests |
| Lint and format | oxlint 1.79.0 with the ported plugins, oxfmt 0.80.0 |
| Env | varlock `.env.schema` files with `pnpm env:check`, ported with the first app |

Versions start at the ones elise-lab pins today. `zod` and `drizzle-orm` are pinned for the whole workspace in the root `pnpm.overrides`, as in elise-lab.

Differences from elise-lab:
- **Effect 4 everywhere.** elise-lab's dashboard still runs Effect 3; elise-os starts on 4 in every project.
- **Tables are named by module** (`core_`, `pos_`, `golf_`, `platform_`), not by elise-lab's groups.
- **The tenant boundary is the database role and policy set in `docs/design/multi-tenancy.md`,** with `elise_app` and `elise_auth`, as in elise-lab's ADR 0027.
- **The terminal is offline-first.** The POS screens keep the local action queue the club's current app uses (POS design, section 3), so the web app must work as an installed web app on a tablet.

## Why

- **It is proven.** The same team runs it in production, with row-level security on Neon through Hyperdrive, Effect in the API, and lint rules written for it.
- **The standards already exist.** `docs/standards/hono.md`, `react.md`, `effect.md`, `contracts.md`, `worker-frontend.md`, `shared-packages.md`, `database.md` and `env.md` are ported from elise-lab and need fitting, not writing.
- **One stack for both projects.** What is learned in one applies to the other.

## Costs

- **Workers limits apply:** CPU time per request and no long-lived connections. Work splits into short transactions, which row-level security needs anyway.
- **Offline on the web** needs a service worker and IndexedDB in the terminal, which elise-lab's dashboard does not have.
- **Card terminals and receipt printers** must work from a browser on a tablet, through WebUSB or Web Bluetooth, the printer's own network interface, or a small local bridge. That choice is open; decide it before building receipts.
