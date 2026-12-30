import type { ContentfulStatusCode } from "hono/utils/http-status";

// -----
// Module code throws these. `app.onError` writes their code and status into the
// envelope, so a client can tell one failure from another (Hono JS 5.2).
// -----
export class AppError extends Error {
  constructor(
    message: string,
    readonly statusCode: ContentfulStatusCode = 500,
    readonly code = "INTERNAL_ERROR",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(message, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}
