# elise-os-web

The dashboard: TanStack Start on Cloudflare Workers, at the root of its address; the routes keep a `/dashboard` prefix that the router hides (`dashboard-address.ts`). A staff member with a login signs in, picks a tenant and a store, and sees the screens their permission role reaches. It is online only. Its screens cover the catalogue, price lists, CSV import, tender types, the daily summary, shifts, refused actions, customers, staff, permission roles, terminals and holidays (`docs/design/dashboard.md`).

The terminal is `apps/elise-pos-web` (ADR 0040).

## Local development

The app reaches the elise-os API over the `API` service binding, so run both:

```bash
pnpm --filter elise-os-api dev
pnpm --filter elise-os-web dev
```

Each `dev` script sets `CLOUDFLARE_DEV_REGISTRY_PATH` to `.wrangler/dev-registry` at the repo root. Without it, `vite dev` and `wrangler dev` look for running Workers in different places, and the app answers that `elise-os-api` is not found. A Worker started another way needs the same variable.

The app is on `http://localhost:3000`, which is the API's `WEB_URL`: dashboard sign-out is refused from any other origin. The app also refuses a dashboard write from any other origin. A manager makes a pairing code on the Terminals screen.

## The retiring service worker

`public/sw.js` takes the place of the terminal's service worker on a tablet that installed it from this address. It drops the cached app and unregisters itself, and leaves the device's stored records.

## Not built yet

- A rate limit on sign-in.
