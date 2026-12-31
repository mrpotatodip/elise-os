# 0036: One module registry, and shared code that names no module

**Status:** accepted, 2026-12-31. The manifest, the list (`@repo/modules`) the database package's wiring of setup and unfinished work, and switching a module on and off, are built; the other wiring is not.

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
