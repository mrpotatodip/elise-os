import { Effect } from "effect";
import { holdsEvery } from "@repo/core";

import type { StaffContext } from "@repo/db";

import { Refused } from "#/lib/effect-runner";

// -----
// A staff member grants no permission, and takes over no staff member, beyond
// what their own permission role holds (ADR 0022).
// -----
export const requireHeld = (actor: StaffContext, permissions: readonly string[]): Effect.Effect<void, Refused> => {
  if (holdsEvery(actor.permissions, permissions)) return Effect.void;
  const message = "This needs a permission you do not have";
  return Effect.fail(new Refused({ status: 403, code: "PERMISSION_NOT_HELD", message }));
};
