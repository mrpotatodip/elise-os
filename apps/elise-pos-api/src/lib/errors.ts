import type { ContentfulStatusCode } from "hono/utils/http-status";

// -----
// Module code throws these. `app.onError` writes their code and status into the
// envelope, so a client can tell one failure from another (Hono JS 3.2).
// -----
export class AppError extends Error {
  constructor(
    message: string,
    readonly statusCode: ContentfulStatusCode = 500,
    readonly code = "INTERNAL_ERROR",
    readonly keepsWrites = false,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Sign in first") {
    super(message, 401, "UNAUTHORIZED");
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string, code = "FORBIDDEN") {
    super(message, 403, code);
    this.name = "ForbiddenError";
  }
}

export class InternalError extends AppError {
  constructor(options: ErrorOptions) {
    super("Something went wrong");
    this.name = "InternalError";
    this.cause = options.cause;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(message, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}
