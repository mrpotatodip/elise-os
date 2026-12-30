import { Effect } from "effect";
import { claimPairing, findTerminalByPairingCode } from "@repo/db";

import type { PairedTerminal, PairTerminalBody } from "@repo/contracts";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { hashSecretToken, newSecretToken } from "#/lib/secret-token";

export const pairTerminalSvc = (
  deps: AppDeps,
  { code }: PairTerminalBody,
): Effect.Effect<PairedTerminal, DbError | NotFound> =>
  Effect.gen(function* () {
    const codeHash = yield* Effect.promise(() => hashSecretToken(code));
    const at = new Date(deps.now());
    const terminal = yield* dbQuery(() => deps.authDb((db) => findTerminalByPairingCode(db, codeHash, at)));
    if (terminal === null) return yield* new NotFound();
    const credential = newSecretToken();
    const credentialHash = yield* Effect.promise(() => hashSecretToken(credential));
    const paired = yield* dbQuery(() =>
      deps.tenantDb((db) => claimPairing(db, terminal, codeHash, credentialHash, at)),
    );
    if (paired === null) return yield* new NotFound();
    return {
      credential,
      terminal: { id: terminal.id, code: paired.code },
      store: { id: terminal.storeId, name: paired.storeName },
    };
  });
