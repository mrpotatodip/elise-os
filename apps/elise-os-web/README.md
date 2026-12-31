# elise-os-web

The web app: TanStack Start on Cloudflare Workers. Today it is the terminal: it installs on a tablet, pairs with a pairing code and signs staff in with their staff PIN, with or without a connection; five wrong tries lock a staff member until a manager unlocks them online (ADR 0021). A signed-in cashier opens a shift and orders, adds a customer by name, takes cash and closes the shift with or without a connection: actions queue on the device and are sent when it returns (ADR 0020).

The dashboard is at `/dashboard`: a staff member with a login signs in, picks a tenant and a store, and sees the screens their permission role reaches. It is online only. Its screens cover the catalogue, price lists, CSV import, tender types, the daily summary, shifts, refused actions, customers, staff, permission roles, terminals and holidays (`docs/design/dashboard.md`).

## Local development

The app reaches the elise-os API over the `API` service binding, so run both:

```bash
pnpm --filter elise-os-api dev
pnpm --filter elise-os-web dev
```

Each `dev` script sets `CLOUDFLARE_DEV_REGISTRY_PATH` to `.wrangler/dev-registry` at the repo root. Without it, `vite dev` and `wrangler dev` look for running Workers in different places, and the app answers that `elise-os-api` is not found. A Worker started another way needs the same variable.

The app is on `http://localhost:3000`, which is the API's `WEB_URL`: dashboard sign-out is refused from any other origin. The app also refuses a dashboard write from any other origin. A manager makes a pairing code on the dashboard's Terminals screen.

The service worker is only built, not run by `dev`. To try installing and opening with no connection:

```bash
pnpm --filter elise-os-web build
cd apps/elise-os-web && CLOUDFLARE_DEV_REGISTRY_PATH=../../.wrangler/dev-registry pnpm exec wrangler dev -c dist/server/wrangler.json
```

## Not built yet

- At the till: voiding, splitting and moving lines, open-price items, tips and tenders other than cash.
- A staff member setting their own new staff PIN at the terminal: a manager sets it.
- A rate limit on sign-in.
