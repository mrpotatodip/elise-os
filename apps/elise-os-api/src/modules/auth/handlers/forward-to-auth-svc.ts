import { Effect } from "effect";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";

import type { AppDeps } from "#/lib/app-deps";
import { onAuth } from "#/lib/auth";
import { type DbError, dbQuery, Refused } from "#/lib/effect-runner";

const AuthFailureSchema = z.object({ code: z.string(), message: z.string() });

const UNKNOWN_FAILURE = { code: "AUTH_FAILED", message: "Sign-in failed" };

// -----
// better-auth answers, so its own origin checks and session cookie apply, and
// the body is put in the envelope (Hono JS 3.1).
// -----
export const forwardToAuthSvc = (
  deps: AppDeps,
  request: Request,
  body: string,
): Effect.Effect<Response, DbError | Refused> =>
  Effect.gen(function* () {
    const forwarded = new Request(request.url, { method: request.method, headers: request.headers, body });
    forwarded.headers.delete("content-length");
    forwarded.headers.set("content-type", "application/json");
    const answer = yield* dbQuery(() => onAuth(deps, (auth) => auth.handler(forwarded)));
    if (!answer.ok) {
      const payload = yield* Effect.promise(() => answer.json());
      const failure = AuthFailureSchema.safeParse(payload);
      // SAFETY: a failed answer has an error status, which carries a body.
      const status = answer.status as ContentfulStatusCode;
      return yield* new Refused({ status, ...(failure.success ? failure.data : UNKNOWN_FAILURE) });
    }
    const response = Response.json({ data: { ok: true }, error: null });
    for (const cookie of answer.headers.getSetCookie()) response.headers.append("set-cookie", cookie);
    return response;
  });
