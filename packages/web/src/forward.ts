export type Api = { readonly fetch: (request: Request) => Promise<Response> };

export const refusal = (status: number, code: string, message: string) =>
  Response.json({ data: null, error: { code, message } }, { status });
export const notFound = () => refusal(404, "NOT_FOUND", "Not found");

// -----
// Only the named headers cross to the API. The host is never looked up, since a
// service binding names the Worker.
// -----
export async function forwardRequest(
  api: Api,
  request: Request,
  route: string,
  forwarded: readonly string[],
): Promise<Response> {
  const headers = new Headers();
  for (const name of forwarded) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const body = request.method === "GET" ? null : await request.arrayBuffer();
  const { search } = new URL(request.url);
  const answer = await api.fetch(
    new Request(`https://elise-pos-api${route}${search}`, { method: request.method, headers, body }),
  );
  const response = new Response(answer.body, answer);
  response.headers.set("cache-control", "no-store");
  return response;
}
