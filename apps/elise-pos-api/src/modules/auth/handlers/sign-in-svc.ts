import { Effect } from "effect";
import { clearSignInTries, countSignInTry } from "@repo/db";

import type { SignInBody } from "@repo/contracts";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, Refused } from "#/lib/effect-runner";
import { forwardToAuthSvc } from "#/modules/auth/handlers/forward-to-auth-svc";

export const signInSvc = (
  deps: AppDeps,
  request: Request,
  body: SignInBody,
): Effect.Effect<Response, DbError | Refused> =>
  Effect.gen(function* () {
    const at = new Date(deps.now());
    const allowed = yield* dbQuery(() => deps.authDb((db) => countSignInTry(db, body.email, at)));
    if (!allowed) {
      const message = "Too many sign-in tries. Try again in 15 minutes.";
      return yield* new Refused({ status: 429, code: "TOO_MANY_TRIES", message });
    }
    const response = yield* forwardToAuthSvc(deps, request, JSON.stringify(body));
    yield* dbQuery(() => deps.authDb((db) => clearSignInTries(db, body.email)));
    return response;
  });
