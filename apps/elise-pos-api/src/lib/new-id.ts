import { idAt, parseInstant } from "@repo/core";

import type { Id } from "@repo/core";

export const newId = <Entity extends string>(): Id<Entity> =>
  idAt<Entity>(parseInstant(Date.now()), crypto.getRandomValues(new Uint8Array(10)));
