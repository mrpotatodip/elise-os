import { MODULE_NAMES } from "@repo/modules";
import { type Api, forwardRequest, notFound, refusal } from "@repo/web";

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
const DASHBOARD_HEADERS = ["content-type", "cookie", "origin"];

const foreignOrigin = () => refusal(403, "ORIGIN_NOT_ALLOWED", "This request did not come from this app");

// -----
// Only the dashboard's routes cross to the API, and no device credential. A
// write must come from the app's own origin, which is the guard against another
// site using the session cookie: the API checks `origin` only on better-auth's
// `/auth` routes.
// -----
export async function forwardToApi(
  api: Api,
  request: Request,
  modules: readonly string[] = MODULE_NAMES,
): Promise<Response> {
  const { pathname, origin } = new URL(request.url);
  const route = dashboardRoute(modules).exec(pathname)?.[1];
  if (route === undefined) return notFound();
  const writes = request.method !== "GET" && request.method !== "HEAD";
  if (writes && request.headers.get("origin") !== origin) return foreignOrigin();
  return forwardRequest(api, request, route, DASHBOARD_HEADERS);
}
