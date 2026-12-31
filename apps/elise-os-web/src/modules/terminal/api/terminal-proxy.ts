import { MODULE_NAMES } from "@repo/modules";

const TERMINAL_ROUTE = /^\/api(\/pairings|\/terminal\/.+)$/u;
const PLATFORM_ROUTES = [
  "invites/acceptance",
  "me",
  "stores",
  "staff",
  "parties",
  "customers",
  "customer-groups",
  "permission-roles",
  "terminals",
  "platform",
];

// -----
// A module's dashboard routes are under its name (ADR 0036).
// -----
const dashboardRoute = (modules: readonly string[]) =>
  new RegExp(`^/api(/auth/sign-(?:in/email|out)|/(?:${[...PLATFORM_ROUTES, ...modules].join("|")})(?:/.+)?)$`, "u");
const TERMINAL_HEADERS = ["authorization", "content-type", "x-staff-session"];
const DASHBOARD_HEADERS = ["content-type", "cookie", "origin"];

export type Api = { readonly fetch: (request: Request) => Promise<Response> };

const refusal = (status: number, code: string, message: string) =>
  Response.json({ data: null, error: { code, message } }, { status });
const notFound = () => refusal(404, "NOT_FOUND", "Not found");
const foreignOrigin = () => refusal(403, "ORIGIN_NOT_ALLOWED", "This request did not come from this app");

const match = (pathname: string, modules: readonly string[]) => {
  const terminal = TERMINAL_ROUTE.exec(pathname)?.[1];
  if (terminal !== undefined) return { route: terminal, forwarded: TERMINAL_HEADERS };
  const dashboard = dashboardRoute(modules).exec(pathname)?.[1];
  return dashboard === undefined ? null : { route: dashboard, forwarded: DASHBOARD_HEADERS };
};

// -----
// Only the listed routes, and only the headers each side reads, cross to the
// API. A terminal route takes no cookie, so a dashboard session in the same
// browser never signs for a terminal; a dashboard route takes no device
// credential. A dashboard write must come from the app's own origin, which is
// the guard against another site using the session cookie: the API checks
// `origin` only on better-auth's `/auth` routes. The host is never looked up,
// since a service binding names the Worker.
// -----
export async function forwardToApi(
  api: Api,
  request: Request,
  modules: readonly string[] = MODULE_NAMES,
): Promise<Response> {
  const { pathname, search, origin } = new URL(request.url);
  const matched = match(pathname, modules);
  if (matched === null) return notFound();
  const { route, forwarded } = matched;
  const writes = request.method !== "GET" && request.method !== "HEAD";
  if (writes && forwarded === DASHBOARD_HEADERS && request.headers.get("origin") !== origin) return foreignOrigin();
  const headers = new Headers();
  for (const name of forwarded) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const body = request.method === "GET" ? null : await request.arrayBuffer();
  const answer = await api.fetch(
    new Request(`https://elise-pos-api${route}${search}`, { method: request.method, headers, body }),
  );
  const response = new Response(answer.body, answer);
  response.headers.set("cache-control", "no-store");
  return response;
}
