export const SHELL_PAGE = "/";

export type Asked = Pick<Request, "url" | "mode" | "method">;
export type ShellCache = { readonly match: (key: string) => Promise<Response | undefined> };

// -----
// A page comes from the network while there is one, so a new deploy shows at
// once; with none, the cached shell opens the app. A file is served from the
// cache the worker filled when it was installed. An `/api/` answer belongs to
// one terminal at one moment and never comes from here. The dashboard is online
// only, so its pages are left to the network.
// -----
const isOnlineOnly = (pathname: string) => /^\/(?:api\/|dashboard(?:\/|$))/u.test(pathname);

export function answerFromShell<Req extends Asked>(
  request: Req,
  origin: string,
  cache: ShellCache,
  send: (request: Req) => Promise<Response>,
): Promise<Response> | null {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== origin || isOnlineOnly(url.pathname)) return null;
  if (request.mode === "navigate") {
    return send(request).catch(async (error: Error) => {
      const shell = await cache.match(SHELL_PAGE);
      if (shell === undefined) throw error;
      return shell;
    });
  }
  return cache.match(url.pathname).then((cached) => cached ?? send(request));
}
