# elise-os-web

The web app: TanStack Start on Cloudflare Workers. Today it is the terminal: it installs on a tablet, pairs with a pairing code and signs staff in with their staff PIN, while online.

## Local development

The app reaches the POS API over the `API` service binding, so run both:

```bash
pnpm --filter elise-pos-api dev
pnpm --filter elise-os-web dev
```

The app is on `http://localhost:3000`. A manager makes a pairing code with `POST /terminals` on the API.

The service worker is only built, not run by `dev`. To try installing and opening with no connection:

```bash
pnpm --filter elise-os-web build
cd apps/elise-os-web && pnpm exec wrangler dev -c dist/server/wrangler.json
```

## Not built yet

- Signing in with no connection, and the action queue.
- A staff member setting their own new staff PIN at the terminal: a manager sets it.
- The dashboard.
