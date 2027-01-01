# elise-pos-web

The terminal: TanStack Start on Cloudflare Workers. It installs on a tablet, pairs with a pairing code and signs staff in with their staff PIN, with or without a connection; five wrong tries lock a staff member until a manager unlocks them online (ADR 0021). After 5 minutes with no touch or key press it asks for the staff PIN again, with the screen kept underneath (ADR 0043). A staff member a sync drops from the terminal copy is signed out. Loading the page again within the idle time keeps them signed in. A signed-in cashier opens a shift and orders, adds a customer by name, takes cash and closes the shift with or without a connection: actions queue on the device and are sent when it returns (ADR 0020).

The dashboard is `apps/elise-os-web` (ADR 0040).

## Local development

The app reaches the elise-os API over the `API` service binding, so run both:

```bash
pnpm --filter elise-os-api dev
pnpm --filter elise-pos-web dev
```

The app is on `http://localhost:3001`. A manager makes a pairing code on the dashboard's Terminals screen (`apps/elise-os-web`).

Each `dev` script sets `CLOUDFLARE_DEV_REGISTRY_PATH` to `.wrangler/dev-registry` at the repo root. Without it, `vite dev` and `wrangler dev` look for running Workers in different places, and the app answers that `elise-os-api` is not found. A Worker started another way needs the same variable.

In a worktree, that path is inside the worktree. To reach an API that runs from the main checkout, start the app with the main checkout's registry:

```bash
cd apps/elise-pos-web && CLOUDFLARE_DEV_REGISTRY_PATH="$(git rev-parse --path-format=absolute --git-common-dir)/../.wrangler/dev-registry" pnpm exec vite dev --port 3001 --strictPort
```

To look at the screens before sign-in with no API, database or paired device, run `pnpm --filter elise-pos-web screens` and open `http://localhost:3002`. Each screen is drawn from the tests' fake API (`gallery/main.tsx`); add one there when you add a screen.

The service worker is only built, not run by `dev`. To try installing and opening with no connection:

```bash
pnpm --filter elise-pos-web build
cd apps/elise-pos-web && CLOUDFLARE_DEV_REGISTRY_PATH=../../.wrangler/dev-registry pnpm exec wrangler dev -c dist/server/wrangler.json
```

## Moving a tablet from the old address

The terminal used to share the dashboard's address. A tablet's pairing and queue do not follow it to the new one. For each tablet, in this order:

1. Before the dashboard's new version is deployed, send every queued action and close the shift.
2. Deploy `elise-pos-web`, then `elise-os-web`.
3. Open the new address, install the app and pair the tablet with a new pairing code.
4. On the dashboard, revoke the tablet's old terminal. This clears the staff PINs that terminal held (ADR 0012), so set new ones for those staff.

## Not built yet

- At the till: voiding, splitting and moving lines, open-price items, tips and tenders other than cash.
- A staff member setting their own new staff PIN at the terminal: a manager sets it.
