import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";

import { forwardToApi } from "#/modules/dashboard";

const proxy = ({ request }: { request: Request }) => forwardToApi(env.API, request);

export const Route = createFileRoute("/api/$")({
  server: { handlers: { GET: proxy, POST: proxy, PUT: proxy, PATCH: proxy, DELETE: proxy } },
});
