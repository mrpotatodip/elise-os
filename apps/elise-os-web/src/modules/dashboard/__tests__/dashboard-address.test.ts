import { describe, expect, it } from "vitest";

import { dashboardAddress } from "../utils/dashboard-address.ts";

const at = (path: string) => ({ url: new URL(path, "https://dashboard.test") });

describe("the dashboard's address", () => {
  it.each([
    ["/", "/dashboard"],
    ["/staff", "/dashboard/staff"],
    ["/catalogue/p1", "/dashboard/catalogue/p1"],
    ["/dashboard/staff", "/dashboard/staff"],
    ["/api/me", "/api/me"],
  ])("routes %s to %s", (path, route) => {
    expect(dashboardAddress.input(at(path)).pathname).toBe(route);
  });

  it.each([
    ["/dashboard", "/"],
    ["/dashboard/staff", "/staff"],
    ["/dashboard/invite#token", "/invite"],
    ["/api/me", "/api/me"],
  ])("shows the route %s as %s", (route, path) => {
    expect(dashboardAddress.output(at(route)).pathname).toBe(path);
  });
});
