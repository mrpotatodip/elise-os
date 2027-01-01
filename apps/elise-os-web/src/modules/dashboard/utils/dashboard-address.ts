// -----
// The dashboard is the whole site, so its address has no `/dashboard`: the
// route tree keeps that prefix and the router adds and drops it here. `/api`
// is the API's and keeps its path.
// -----
const ROOT = "/dashboard";

const isRouted = (pathname: string) => pathname === ROOT || pathname.startsWith(`${ROOT}/`);

export const dashboardAddress = {
  input: ({ url }: { url: URL }) => {
    const { pathname } = url;
    if (isRouted(pathname) || pathname.startsWith("/api/")) return url;
    url.pathname = pathname === "/" ? ROOT : `${ROOT}${pathname}`;
    return url;
  },
  output: ({ url }: { url: URL }) => {
    if (isRouted(url.pathname)) url.pathname = url.pathname.slice(ROOT.length) || "/";
    return url;
  },
};
