# Shared packages

Ported from ts-elise-lab (ADR 0004) and fitted to `packages/web`.

**Covers:** `packages/*` libraries with runtime code that apps import. Today that is `@repo/web`, what the two web apps share (ADR 0040).

**Doesn't cover:** `packages/core` and the modules (Core and modules), the contracts package (Contracts) and `packages/db` (Database).

| # | Section |
|---|---|
| 1 | [Shared packages: Layout and entry points](#1-shared-packages-layout-and-entry-points) |
| 2 | [Shared packages: Boundaries](#2-shared-packages-boundaries) |

---

## 1. Shared packages: Layout and entry points

**1.1 `[House]` Code is shared once a second app uses it.** What only one app uses stays in that app.

**1.2 `[House]` Apps import from the package's `exports` entries only:** `@repo/web` for code and `@repo/web/styles.css` for the styles. Never add an entry for a single code file.

**1.3 `[House]` No build step** (Contracts). `exports` point at source, and each app's bundler compiles it.

**1.4 `[House]` Every import is a declared dependency,** and apps depend on the package as `"workspace:*"`.

---

## 2. Shared packages: Boundaries

**2.1 `[House]` A package never imports an app, and no app imports another app.**

**2.2 `[House]` The app passes in all I/O.** A package never reads env vars, Worker bindings or a session itself. `apiClient()` is given its `fetch`, and `forwardRequest()` is given the API binding.

**2.3 `[House]` Which routes an app forwards to the API is decided in the app,** never in the package.

**2.4 `[House]` A package change is a change to every app that imports it.** Typecheck and test both web apps.
