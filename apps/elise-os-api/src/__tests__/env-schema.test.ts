import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { checkValues } from "../../../../scripts/env-schema.mjs";

const project = join(dirname(fileURLToPath(import.meta.url)), "../..");

const VALID = { AUTH_SECRET: "t".repeat(32), API_URL: "http://localhost:8787", WEB_URL: "http://localhost:3000" };

describe("the API's env schema", () => {
  it("accepts valid values", () => {
    expect(checkValues(project, VALID)).toMatchObject({ ok: true });
  });

  it.each([
    ["AUTH_SECRET", ""],
    ["AUTH_SECRET", "too-short"],
    ["API_URL", ""],
    ["API_URL", "not a url"],
    ["WEB_URL", ""],
    ["WEB_URL", "not a url"],
  ])("refuses %s of %j and names it", (key, value) => {
    const result = checkValues(project, { ...VALID, [key]: value });
    expect(result.ok).toBe(false);
    expect(result.output).toContain(key);
  });
});
