# 0040: The terminal and the dashboard are two web apps

**Status:** accepted and built, 2026-12-31 (issue 77).

## Decision

- `apps/elise-pos-web` is the terminal, at a new address. `apps/elise-os-web` keeps its name and address and is the dashboard.
- `packages/web` (`@repo/web`) holds what both use. No app imports another app.
- Each app's `/api` proxy forwards only its own routes.
- The dashboard ships a service worker at the terminal's old path, which drops the cached app and unregisters itself.

## Why

- **One deploy shipped both,** so a dashboard change could break the till.
- **They run differently:** the terminal is installed and works offline on a paired tablet; the dashboard is online only, on a laptop.

## Costs

- A paired tablet must be paired again, and queued actions do not follow it. The cutover is in `apps/elise-pos-web/README.md`.
- One more Worker to deploy.
- A module with a terminal part and a dashboard part has a folder and a wiring entry in each app.

## Options not taken

- **One app with separate routes,** as before: one deploy for both.
