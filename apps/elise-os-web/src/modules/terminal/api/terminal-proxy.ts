const TERMINAL_ROUTE = /^\/api(\/pairings|\/terminal\/.+)$/u;
const DASHBOARD_ROUTE =
  /^\/api(\/auth\/sign-(?:in\/email|out)|\/(?:invites\/acceptance|me|stores|staff|parties|customers|customer-groups|permission-roles|terminals|pos|golf)(?:\/.+)?)$/u;
const TERMINAL_HEADERS = ["authorization", "content-type", "x-staff-session"];
const DASHBOARD_HEADERS = ["content-type", "cookie", "origin"];

export type Api = { readonly fetch: (request: Request) => Promise<Response> };

const notFound = () =>
  Response.json({ data: null, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });

const match = (pathname: string) => {
  const terminal = TERMINAL_ROUTE.exec(pathname)?.[1];
  if (terminal !== undefined) return { route: terminal, forwarded: TERMINAL_HEADERS };
  const dashboard = DASHBOARD_ROUTE.exec(pathname)?.[1];
  return dashboard === undefined ? null : { route: dashboard, forwarded: DASHBOARD_HEADERS };
};

// -----
// Only the listed routes, and only the headers each side reads, cross to the
// API. A terminal route takes no cookie, so a dashboard session in the same
// browser never signs for a terminal; a dashboard route takes no device
// credential. The API checks `origin` against the web app's own, which is its
// guard against another site using the session cookie. The host is never looked
// up, since a service binding names the Worker.
// -----
export async function forwardToApi(api: Api, request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const matched = match(pathname);
  if (matched === null) return notFound();
  const { route, forwarded } = matched;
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
