# 0036: One module registry, and shared code that names no module

**Status:** accepted, 2026-12-31. The manifest, the list (`@repo/modules`), the database package's wiring of setup, the server's routes, sync actions, line hooks, terminal copy parts and payment checks, and switching a module on are built; the other wiring and switching off are not.

## Decision

A module ships with the platform and is on or off for a whole tenant. There are no plugins installed at run time.

- **Flat, with dependencies:** each module lists the modules it needs, with no cycles. It has no parent. A module can need several others, as golf will need the POS and may later need bookings.
- **Registry:** `@repo/core` defines the shape of a module's manifest: name, dependencies and permissions. Each module exports its manifest. A new package, `@repo/modules`, imports every module and exports the full list. It holds no routes, screens or tables.
- **Wiring:** each app, `@repo/contracts` and `@repo/db` connect modules in one wiring file each. Other shared code and lower modules never name a higher module. Lint enforces it.
- **Terminal and dashboard:** the terminal offers named slots that modules fill: start an order, order details and order search. A module that needs a full screen registers one. Each module above the POS gets its own group in the dashboard menu.
- **Switching:** only we switch a module, by a developer command, and the audit log records it.
  - On: refused while a module it needs is off. The command requires the permission role that receives the module's permissions, then runs the module's setup.
  - Off: refused while another module that is on needs it, or while it has unfinished work, which the command lists. Data is kept and hidden. An action still queued on an offline terminal becomes a refused action.
- **The platform core works alone:** a tenant can run without the POS, and gets no POS setup.
- **One API:** every module's routes live in the one API Worker.

## Server extension points

A module's entry in the API's wiring file, `apps/elise-pos-api/src/wiring.ts`, connects these. The app is built with a set of entries, so a test adds a module of its own.

- **Routes:** a terminal route is under `/terminal/<name>/` and needs the module and all it needs. A dashboard route is under `/<name>/` and needs the module.
- **Sync actions:** their Zod shapes (in `packages/contracts/src/wiring/index.ts`) and one handler. Each type starts with the module's name. The handler runs in the action's transaction and can sell a POS line. With the module off, the action alone is refused as `MODULE_OFF`.
- **Terminal copy part:** a top level key of the copy with the module's name, with its Zod shape in the contracts' wiring file. The key is null while the module is off.
- **Payment check** (ADR 0024): may refuse payment of an order with a message, and only while the module is on. It is asked for direct payments and for payments synced from a terminal.
- **Order line hooks** (ADR 0037): told of added and split lines, and only while the module is on.

## Why

- **The first golf branches had to change shared code.** The sync, terminal copy, contracts and terminal screens name golf directly, so each new module would edit them all again.
- **Nobody can grant a permission they do not hold** (ADR 0022), so a module switched on later is unusable until some role receives its permissions. A role found by the name "Manager" misses a tenant that renamed it.
- **Unfinished work loses its checks.** With golf off, an order with a locker key out could be paid.
- **One transaction** covers a golf action and the POS commands it calls (ADR 0024). Separate Workers would break it.

## Costs

- One more package, and one more layer between a module and the screen that shows it.
- Golf merges with its direct imports and is then changed again.
- A new module still needs a deploy, and a migration for the allowed names in `tenant_modules`.
- Switching off can wait on staff to finish their work. There is no way to force it.

## Options not taken

- **A tree (core, POS, golf under it).** A module could have only one parent.
- **Plugins loaded at run time.** They add versioning, security and migration problems, and only help if other companies write modules.
- **The registry before golf.** It would rework about seven open branches, and a registry drawn from one module would be a guess.
- **Each app keeps its own module list.** The lists would drift apart.
- **On or off per store.** No customer needs it yet.
