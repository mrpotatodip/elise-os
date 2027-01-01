import { Effect } from "effect";
import { parseId } from "@repo/core";
import { switchModuleOff, switchModuleOn, SwitchRefused, SwitchTargetNotFound } from "@repo/db";

import type { Acknowledged, SetTenantModuleBody, TenantModuleParam } from "@repo/contracts";

import type { AppDeps } from "#/lib/app-deps";
import { DbError, NotFound, Refused } from "#/lib/effect-runner";
import type { Session } from "#/types/app-env";

const failureOf = (cause: unknown) => {
  if (cause instanceof SwitchRefused)
    return new Refused({ status: 409, code: "SWITCH_REFUSED", message: cause.message });
  if (cause instanceof SwitchTargetNotFound) return new NotFound();
  return new DbError({ cause });
};

export const setTenantModuleSvc = (
  deps: AppDeps,
  session: Session,
  { tenantId, module }: TenantModuleParam,
  { on, role }: SetTenantModuleBody,
): Effect.Effect<Acknowledged, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { platformDb } = deps;
    if (platformDb === null) return yield* new NotFound();
    const target = { tenantId: parseId<"Tenant">(tenantId), module, superuserLoginId: session.login.id };
    yield* Effect.tryPromise({
      try: () =>
        platformDb((db) => {
          if (!on) return switchModuleOff(db, target);
          const pos = {
            standardPriceListId: deps.newId<"PriceList">(),
            counterChannelId: deps.newId<"Channel">(),
            cashTenderTypeId: deps.newId<"TenderType">(),
          };
          return switchModuleOn(db, { ...target, role, pos });
        }),
      catch: failureOf,
    });
    return { ok: true };
  });
