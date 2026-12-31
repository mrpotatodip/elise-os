import { validator } from "hono-openapi";
import type { ValidationTargets } from "hono";
import type { z } from "zod";

import { ValidationError } from "#/lib/errors";

type IssuePath = ReadonlyArray<PropertyKey | { key: PropertyKey }> | undefined;

const issuePath = (path: IssuePath): string =>
  (path ?? []).map((segment) => String(segment instanceof Object ? segment.key : segment)).join(".");

export function zValidator<Schema extends z.ZodType, Target extends keyof ValidationTargets>(
  target: Target,
  schema: Schema,
) {
  return validator(target, schema, (result) => {
    if (result.success) return;
    const message = result.error.map((issue) => `${issuePath(issue.path) || target}: ${issue.message}`).join("; ");
    throw new ValidationError(message);
  });
}
