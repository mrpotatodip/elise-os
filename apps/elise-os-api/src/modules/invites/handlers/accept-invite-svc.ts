import { Effect } from "effect";
import { acceptInvite, createLogin, findInviteByToken, findInvitee } from "@repo/db";
import { hashPassword } from "better-auth/crypto";

import type { Id } from "@repo/core";
import type { AcceptInviteBody, Acknowledged } from "@repo/contracts";
import type { Invite } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { findSession } from "#/lib/find-session";
import { hashSecretToken } from "#/lib/secret-token";

const newLoginSvc = (
  deps: AppDeps,
  invite: Invite,
  name: string,
  password: string,
  email: string | undefined,
): Effect.Effect<Id<"Login">, DbError | Refused> =>
  Effect.gen(function* () {
    const address = invite.email ?? email;
    if (address === undefined) {
      return yield* new Refused({ status: 400, code: "EMAIL_REQUIRED", message: "A new login needs an email" });
    }
    const passwordHash = yield* dbQuery(() => hashPassword(password));
    const login = { id: deps.newId<"Login">(), accountId: deps.newId<"Account">(), email: address, passwordHash };
    const loginId = yield* dbQuery(() => deps.authDb((db) => createLogin(db, name, login)));
    if (loginId === null) {
      const message = "This email already has a login: sign in, then accept the invite";
      return yield* new Refused({ status: 409, code: "LOGIN_EXISTS", message });
    }
    return loginId;
  });

const usedLink = () =>
  new Refused({ status: 410, code: "INVITE_USED", message: "This invite link has already been used" });
const expiredLink = () =>
  new Refused({ status: 410, code: "INVITE_EXPIRED", message: "This invite link has expired or was replaced" });

const signedInLoginSvc = (deps: AppDeps, headers: Headers): Effect.Effect<Id<"Login">, DbError | Refused> =>
  Effect.gen(function* () {
    const session = yield* dbQuery(() => findSession(deps, headers));
    if (session === null) {
      return yield* new Refused({ status: 401, code: "UNAUTHORIZED", message: "Sign in first" });
    }
    return session.login.id;
  });

export const acceptInviteSvc = (
  deps: AppDeps,
  headers: Headers,
  { token, password, email }: AcceptInviteBody,
): Effect.Effect<Acknowledged, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const tokenHash = yield* Effect.promise(() => hashSecretToken(token));
    const at = new Date(deps.now());
    const invite = yield* dbQuery(() => deps.authDb((db) => findInviteByToken(db, tokenHash, at)));
    if (invite === null) return yield* new NotFound();
    if (invite === "used") return yield* usedLink();
    if (invite === "expired") return yield* expiredLink();
    const invitee = yield* dbQuery(() => deps.tenantDb((db) => findInvitee(db, invite)));
    if (invitee === null) return yield* new NotFound();
    const loginId =
      password === undefined
        ? yield* signedInLoginSvc(deps, headers)
        : yield* newLoginSvc(deps, invite, invitee.name, password, email);
    const outcome = yield* dbQuery(() => deps.tenantDb((db) => acceptInvite(db, invite, loginId, at)));
    if (outcome === "used") return yield* usedLink();
    if (outcome === "login_in_use") {
      const message = "This login is already another staff member here";
      return yield* new Refused({ status: 409, code: "LOGIN_IN_USE", message });
    }
    return { ok: true };
  });
