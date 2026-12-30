const TERMINAL_ROUTE = /^\/api(\/pairings|\/terminal\/.+)$/u;
const FORWARDED_HEADERS = ["authorization", "content-type", "x-staff-session"];

export type Api = { readonly fetch: (request: Request) => Promise<Response> };

const notFound = () =>
  Response.json({ data: null, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });

// -----
// Only the terminal's routes, and only the headers they read, cross to the API:
// this Worker is not a way into the dashboard routes, and no cookie goes with
// the request. The host is never looked up, since a service binding names the Worker.
// -----
export async function forwardToApi(api: Api, request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const route = TERMINAL_ROUTE.exec(pathname)?.[1];
  if (route === undefined) return notFound();
  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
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
