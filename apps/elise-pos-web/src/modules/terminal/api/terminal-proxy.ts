import { type Api, forwardRequest, notFound } from "@repo/web";

const TERMINAL_ROUTE = /^\/api(\/pairings|\/terminal\/.+)$/u;
const TERMINAL_HEADERS = ["authorization", "content-type", "x-staff-session"];

// -----
// Only the terminal's routes cross to the API, and no cookie, so a dashboard
// session in the same browser never signs for a terminal.
// -----
export async function forwardToApi(api: Api, request: Request): Promise<Response> {
  const route = TERMINAL_ROUTE.exec(new URL(request.url).pathname)?.[1];
  return route === undefined ? notFound() : forwardRequest(api, request, route, TERMINAL_HEADERS);
}
