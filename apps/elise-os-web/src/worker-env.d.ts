// -----
// The runtime types of Workers clash with the DOM's, so `cf-typegen` leaves them
// out. These are the two names its `Env` and the server route need.
// -----
type Fetcher = { readonly fetch: (request: Request) => Promise<Response> };

declare module "cloudflare:workers" {
  export const env: Env;
}
