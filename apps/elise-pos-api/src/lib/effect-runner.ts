import { Cause, Data, Effect, Exit, Option } from "effect";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import { AppError, InternalError, NotFoundError } from "#/lib/errors";

export class DbError extends Data.TaggedError("DbError")<{ cause: unknown }> {}
export class NotFound extends Data.TaggedError("NotFound") {}
export class Refused extends Data.TaggedError("Refused")<{
  status: ContentfulStatusCode;
  code: string;
  message: string;
}> {}

export type AppFailure = DbError | NotFound | Refused;

export const dbQuery = <Result>(run: () => Promise<Result>): Effect.Effect<Result, DbError> =>
  Effect.tryPromise({ try: run, catch: (cause) => new DbError({ cause }) });

function toAppError(failure: AppFailure): AppError {
  switch (failure._tag) {
    case "NotFound":
      return new NotFoundError();
    case "Refused":
      return new AppError(failure.message, failure.status, failure.code);
    case "DbError":
      return new InternalError({ cause: failure.cause });
  }
}

export async function runEffect<Result>(effect: Effect.Effect<Result, AppFailure>): Promise<Result> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return exit.value;
  const failure = Cause.findErrorOption(exit.cause);
  if (Option.isSome(failure)) throw toAppError(failure.value);
  throw new InternalError({ cause: Cause.squash(exit.cause) });
}
