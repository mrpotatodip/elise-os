import { Cause, Data, Effect, Exit, Option } from "effect";
import { InvalidIdError } from "@repo/core";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import { AppError, InternalError, NotFoundError, ValidationError } from "#/lib/errors";

export class DbError extends Data.TaggedError("DbError")<{ cause: unknown }> {}
export class NotFound extends Data.TaggedError("NotFound") {}
export class Refused extends Data.TaggedError("Refused")<{
  status: ContentfulStatusCode;
  code: string;
  message: string;
  keepsWrites?: boolean;
}> {}

export type AppFailure = DbError | NotFound | Refused;

export const dbQuery = <Result>(run: () => Promise<Result>): Effect.Effect<Result, DbError> =>
  Effect.tryPromise({ try: run, catch: (cause) => new DbError({ cause }) });

class Undone extends Error {
  constructor(readonly failure: Cause.Cause<AppFailure>) {
    super("The savepoint was rolled back");
  }
}

// -----
// Runs `apply` in a nested transaction, which `open` starts. A failure rolls
// back what `apply` wrote and stays a typed failure, so the caller can answer
// it and go on in the outer transaction.
// -----
export const inSavepoint = <Savepoint, Result>(
  open: (run: (savepoint: Savepoint) => Promise<Result>) => Promise<Result>,
  apply: (savepoint: Savepoint) => Effect.Effect<Result, AppFailure>,
): Effect.Effect<Result, AppFailure> =>
  dbQuery(() =>
    open(async (savepoint) => {
      const exit = await Effect.runPromiseExit(apply(savepoint));
      if (Exit.isFailure(exit)) throw new Undone(exit.cause);
      return exit.value;
    }),
  ).pipe(
    Effect.catchTag("DbError", (error): Effect.Effect<never, AppFailure> =>
      error.cause instanceof Undone ? Effect.failCause(error.cause.failure) : Effect.fail(error),
    ),
  );

function toAppError(failure: AppFailure): AppError {
  switch (failure._tag) {
    case "NotFound":
      return new NotFoundError();
    case "Refused":
      return new AppError(failure.message, failure.status, failure.code, failure.keepsWrites);
    case "DbError":
      return new InternalError({ cause: failure.cause });
  }
}

export async function runEffect<Result>(effect: Effect.Effect<Result, AppFailure>): Promise<Result> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return exit.value;
  const failure = Cause.findErrorOption(exit.cause);
  if (Option.isSome(failure)) throw toAppError(failure.value);
  const defect = Cause.squash(exit.cause);
  if (defect instanceof InvalidIdError) throw new ValidationError("An ID is a lowercase UUIDv7");
  throw new InternalError({ cause: defect });
}
