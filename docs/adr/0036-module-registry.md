# 0036: One module registry, and shared code that names no module

**Status:** accepted and built, 2026-12-31. The boundary that lint enforces is `docs/standards/core-and-modules.md` 2.6. Amended by ADR 0038: a superuser also switches from the dashboard.

## Decision

A module ships with the platform and is on or off for a whole tenant. There are no plugins installed at run time.

- **Flat, with dependencies:** each module lists the modules it needs, with no cycles. It has no parent. A module can need several others, as golf will need the POS and may later need bookings.
- **Registry:** `@repo/core` defines the shape of a module's manifest: name, dependencies and permissions. Each module exports its manifest. A new package, `@repo/modules`, imports every module and exports the full list. It holds no routes, screens or tables.
- **Wiring:** each app, `@repo/contracts` and `@repo/db` connect modules in one wiring file each. Other shared code and lower modules never name a higher module. Lint enforces it.
- **Terminal and dashboard:** on the terminal, a module registers a full screen of its own, and adds to the selling screen only an order's search and summary line (ADR 0039). Each module above the POS gets its own group in the dashboard menu.
- **Switching:** only we switch a module, by a developer command or as a superuser on the dashboard (ADR 0038), and the audit log records it.
  - On: refused while a module it needs is off. The command requires the permission role that receives the module's permissions, then runs the module's setup.
  - Off: refused while another module that is on needs it, or while it has unfinished work, which the command lists. Data is kept and hidden. An action still queued on an offline terminal becomes a refused action, each by itself, and the rest of the queue applies. The dashboard's list of refused actions belongs to the POS, so it is hidden while the POS is off.
- **The platform core works alone:** a tenant can run without the POS, and gets no POS setup.
- **One API:** every module's routes live in the one API Worker.

## Server extension points

A module's entry in the API's wiring file, `apps/elise-os-api/src/wiring.ts`, connects these. The app is built with a set of entries, so a test adds a module of its own.

- **Routes:** a terminal route is under `/terminal/<name>/` and needs the module and all it needs. A dashboard route is under `/<name>/` and needs the module.
- **Sync actions:** their Zod shapes (in `packages/contracts/src/wiring/index.ts`) and one handler. Each type starts with the module's name. The handler runs in the action's transaction and can sell a POS line. With the module off, the action alone is refused as `MODULE_OFF`.
- **Terminal copy part:** a top level key of the copy with the module's name, with its Zod shape in the contracts' wiring file. The key is null while the module is off.
- **Payment check** (ADR 0024): may refuse payment of an order with a message, and only while the module is on. It is asked for direct payments and for payments synced from a terminal.
- **Order line hooks** (ADR 0037): told of added and split lines, and only while the module is on.

## Terminal extension points

A module's entry in the terminal's wiring file, `apps/elise-pos-web/src/wiring.ts`, connects these. Their shape is `TerminalModule`, in `apps/elise-pos-web/src/modules/shared/utils/shared-terminal-module.ts`. The terminal is built with a set of entries, so a test adds a module of its own.

- **Screen** (ADR 0039): a tab beside selling, shown while the module is on. It is given the order it was opened on and can send the cashier back to sell on one. Every form of the module's is here.
- **Summary and search:** one read-only line on the order, with a button that opens the screen, and what an order is also listed and found by.
- **Actions:** the module's screens ask for them; it turns one into a queued action of its own type, offline, and may refuse it. It says how a queued action changes the order view.
- **Order view:** what it keeps about an order, under its name, read from its part of the terminal copy. It may keep a paid or void order on the register.
- **Register view** (ADR 0046): what it keeps that belongs to no order, under its name, read the same way.
- **Payment check** (ADR 0024): the same answer and message as the server's. The first refusal in list order answers, and a module whose copy part is null is not asked.
- **Order line hook** (ADR 0037): told of added lines while the module is on. The register splits no lines, so it has no split hook.
- **Question before an item** (ADR 0044): asked before an item is added to an order.
- **Words** for its refusal and flag codes, and the message for an external ID another order holds.
- **A value kept on the device** between actions, such as golf's passport count.

## Dashboard extension point

A module's entry in the dashboard's wiring file, `apps/elise-os-web/src/wiring.ts`, takes its dashboard part. Its shape is `DashboardModule`, in `apps/elise-os-web/src/lib/dashboard-module.ts`.

- **Menu group:** the group's title, and its screens with the permissions each needs. The group is shown while the module is on and the staff member may open one of its screens. A screen that is not shown answers "Page not found" at its address.
- **Routes:** a screen's route file is still in `apps/elise-os-web/src/routes/dashboard`, as the router builds its routes from files.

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
