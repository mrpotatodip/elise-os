import { describe, expect, it } from "vitest";

import { mayOpenScreen, visibleScreens } from "../utils/dashboard-navigation.ts";

const paths = (permissions: string[], modules: string[]) =>
  visibleScreens(permissions, modules).map((screen) => screen.path);

describe("the dashboard's navigation", () => {
  it.each([
    ["no permission and no module", [], [], ["customers", "holidays"]],
    [
      "no permission with POS on",
      [],
      ["pos"],
      ["catalogue", "price-lists", "tender-types", "refused-actions", "customers", "holidays"],
    ],
    ["staff.manage", ["staff.manage"], [], ["customers", "staff", "roles", "holidays"]],
    ["terminal.manage", ["terminal.manage"], [], ["customers", "terminals", "holidays"]],
    ["terminal.manage with golf on", ["terminal.manage"], ["golf"], ["customers", "terminals", "outlets", "holidays"]],
    ["report.view with POS off", ["report.view"], [], ["customers", "holidays"]],
    ["report.view with golf on", ["report.view"], ["golf"], ["golf-report", "customers", "holidays"]],
  ])("with %s shows only what that reaches", (_, permissions, modules, expected) => {
    expect(paths(permissions, modules)).toEqual(expected);
  });

  it.each([
    ["caddies", "caddie.manage"],
    ["charge-types", "catalogue.manage"],
  ])("shows %s only with the golf module and %s", (path, permission) => {
    expect(paths([permission], ["pos", "golf"])).toContain(path);
    expect(paths([permission], ["pos"])).not.toContain(path);
    expect(paths([], ["pos", "golf"])).not.toContain(path);
  });

  it("shows the CSV import only with both of its permissions", () => {
    expect(paths(["catalogue.manage"], ["pos"])).not.toContain("import");
    expect(paths(["catalogue.manage", "price.manage"], ["pos"])).toContain("import");
  });

  it("shows the trading screens with report.view and POS on", () => {
    expect(paths(["report.view"], ["pos"])).toEqual(expect.arrayContaining(["daily-summary", "shifts"]));
  });

  it.each([
    ["/dashboard", true],
    ["/dashboard/customers", true],
    ["/dashboard/staff", false],
    ["/dashboard/catalogue/p1", false],
  ])("opens %s only where the navigation would lead: %s", (pathname, open) => {
    expect(mayOpenScreen(pathname, [], [])).toBe(open);
  });
});
