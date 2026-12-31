import { describe, expect, it } from "vitest";

import { SuperuserArgsSchema } from "../cli/superuser-args.ts";

describe("the superuser command's arguments", () => {
  it.each(["grant", "revoke"])("takes %s with an email", (action) => {
    expect(SuperuserArgsSchema.parse({ action, email: "ana@example.com" })).toEqual({
      action,
      email: "ana@example.com",
    });
  });

  it.each([
    ["no action", { email: "ana@example.com" }],
    ["another action", { action: "list", email: "ana@example.com" }],
    ["no email", { action: "grant" }],
    ["a name that is not an email", { action: "grant", email: "ana" }],
  ])("refuses %s", (_, args) => {
    expect(SuperuserArgsSchema.safeParse(args).success).toBe(false);
  });
});
