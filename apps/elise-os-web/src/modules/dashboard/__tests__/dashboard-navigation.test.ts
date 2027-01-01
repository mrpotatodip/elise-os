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

const POS_GROUPS = [
  ["POS", ["catalogue", "price-lists", "import", "tender-types", "daily-summary", "shifts", "refused-actions"]],
];

const CORE_GROUPS = [
  ["People", ["customers", "staff", "roles"]],
  ["Store", ["terminals", "holidays"]],
  ["Help", ["help"]],
];

describe("the dashboard's menu", () => {
  it("puts the core's groups first, then the POS's, then the Golf group", () => {
    expect(menu(EVERY_PERMISSION, ["pos", "golf"])).toEqual([
      ...CORE_GROUPS,
      ...POS_GROUPS,
      ["Golf", ["charge-types", "golf-report", "caddies", "outlets"]],
    ]);
  });

  it("puts each group under the section of what owns it", () => {
    const sections = dashboardMenu(EVERY_PERMISSION, ["pos", "golf"], WEB_MODULES).map((group) => group.section);

    expect(sections).toEqual(["Core", "Core", "Core", "Plugins", "Plugins"]);
  });

  it.each([
    ["golf is off", EVERY_PERMISSION, ["pos"]],
    ["the staff member may open none of its screens", ["staff.manage", "price.manage"], ["pos", "golf"]],
  ])("has no Golf group when %s", (_, permissions, modules) => {
    expect(menu(permissions, modules).map(([title]) => title)).toEqual(["People", "Store", "Help", "POS"]);
  });

  it.each([
    ["no permission and no module", [], [], ["customers", "holidays", "help"]],
    [
      "no permission with POS on",
      [],
      ["pos"],
      ["customers", "holidays", "help", "catalogue", "price-lists", "tender-types", "refused-actions"],
    ],
    ["staff.manage", ["staff.manage"], [], ["customers", "staff", "roles", "holidays", "help"]],
    ["terminal.manage", ["terminal.manage"], [], ["customers", "terminals", "holidays", "help"]],
    [
      "terminal.manage with golf on",
      ["terminal.manage"],
      ["golf"],
      ["customers", "terminals", "holidays", "help", "outlets"],
    ],
    ["report.view with POS off", ["report.view"], [], ["customers", "holidays", "help"]],
    ["report.view with golf on", ["report.view"], ["golf"], ["customers", "holidays", "help", "golf-report"]],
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

    expect(dashboardMenu([], ["fake"], wired).find((group) => group.title === "Fake")).toMatchObject({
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
