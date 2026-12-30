import { Hono } from "hono";
import { AppError, NotFoundError } from "#/lib/errors";

export type AppEnv = { Bindings: Record<never, never> };

// -----
// Every JSON response is the envelope: `{ data, error: null }` on success and
// `{ data: null, error: { code, message } }` on failure (Hono JS 4.1). An error
// that is not an AppError answers 500 without its message, which may hold
// internals.
// -----
export const buildApp = () => {
  const app = new Hono<AppEnv>();

  app.get("/health", (c) => c.json({ data: { ok: true }, error: null }));

  app.notFound(() => {
    throw new NotFoundError();
  });

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json({ data: null, error: { code: err.code, message: err.message } }, err.statusCode);
    }
    return c.json({ data: null, error: { code: "INTERNAL_ERROR", message: "Something went wrong" } }, 500);
  });

  return app;
};
