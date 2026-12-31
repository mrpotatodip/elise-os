import { Flag } from "lucide-react";
import { describe, expect, it } from "vitest";

import { WEB_MODULES } from "#/wiring";

import { dashboardMenu, mayOpenScreen, screenAt } from "../utils/dashboard-navigation.ts";

const EVERY_PERMISSION = [
  "caddie.manage",
  "catalogue.manage",
  "price.manage",
  "report.view",
  "staff.manage",
  "terminal.manage",
];

const menu = (permissions: string[], modules: string[]) =>
  dashboardMenu(permissions, modules, WEB_MODULES).map((group) => [
    group.title,
    group.screens.map((screen) => screen.path),
  ]);

const paths = (permissions: string[], modules: string[]) =>
  dashboardMenu(permissions, modules, WEB_MODULES).flatMap((group) => group.screens.map((screen) => screen.path));

const OWN_GROUPS = [
  ["Selling", ["catalogue", "price-lists", "import", "tender-types"]],
  ["Trading", ["daily-summary", "shifts", "refused-actions"]],
  ["People", ["customers", "staff", "roles"]],
  ["Store", ["terminals", "holidays"]],
];

describe("the dashboard's menu", () => {
  it("puts every golf screen in the Golf group, below the groups of the core and the POS", () => {
    expect(menu(EVERY_PERMISSION, ["pos", "golf"])).toEqual([
      ...OWN_GROUPS,
      ["Golf", ["charge-types", "golf-report", "caddies", "outlets"]],
    ]);
  });

  it.each([
    ["golf is off", EVERY_PERMISSION, ["pos"]],
    ["the staff member may open none of its screens", ["staff.manage", "price.manage"], ["pos", "golf"]],
  ])("has no Golf group when %s", (_, permissions, modules) => {
    expect(menu(permissions, modules).map(([title]) => title)).toEqual(["Selling", "Trading", "People", "Store"]);
  });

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
    ["terminal.manage with golf on", ["terminal.manage"], ["golf"], ["customers", "terminals", "holidays", "outlets"]],
    ["report.view with POS off", ["report.view"], [], ["customers", "holidays"]],
    ["report.view with golf on", ["report.view"], ["golf"], ["customers", "holidays", "golf-report"]],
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

  it("gives a module's screen its own group", () => {
    const wired = {
      ...WEB_MODULES,
      fake: {
        dashboard: { title: "Fake", screens: [{ path: "stamps", title: "Stamps", needs: [], icon: Flag }] },
      },
    };

    expect(dashboardMenu([], ["fake"], wired).at(-1)).toMatchObject({
      title: "Fake",
      screens: [{ path: "stamps" }],
    });
    expect(mayOpenScreen("/dashboard/stamps", [], ["fake"], wired)).toBe(true);
    expect(mayOpenScreen("/dashboard/stamps", [], [], wired)).toBe(false);
    expect(screenAt("/dashboard/stamps", wired)?.title).toBe("Stamps");
  });

  it.each([
    ["/dashboard", [], [], true],
    ["/dashboard/customers", [], [], true],
    ["/dashboard/staff", [], [], false],
    ["/dashboard/catalogue/p1", [], [], false],
    ["/dashboard/caddies", ["caddie.manage"], ["pos", "golf"], true],
    ["/dashboard/caddies", ["caddie.manage"], ["pos"], false],
    ["/dashboard/golf-report", [], ["pos", "golf"], false],
  ])("opens %s only where the navigation would lead", (pathname, permissions, modules, open) => {
    expect(mayOpenScreen(pathname, permissions, modules, WEB_MODULES)).toBe(open);
  });
});
