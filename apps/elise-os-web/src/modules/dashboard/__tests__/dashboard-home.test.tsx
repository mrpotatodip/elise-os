import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardHome } from "../components/dashboard-home.tsx";
import { DashboardStoreContext } from "../hooks/use-dashboard-store.ts";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(cleanup);

const STORE = { id: "01900000-0000-7000-8000-000000000003", name: "Harbour Shop", timezone: "Asia/Manila" };

const open = (permissions: string[]) =>
  renderDashboard(
    <DashboardStoreContext value={STORE}>
      <DashboardHome />
    </DashboardStoreContext>,
    new Map<string, Answer>([
      ["/api/me", me({ permissions })],
      [`/api/stores/${STORE.id}`, { ...STORE, dayCutoffMinutes: 0, holidays: [] }],
      [`/api/pos/stores/${STORE.id}/sync-actions?status=open`, []],
      ["/api/pos/products?archived=false", []],
    ]),
  );

describe("the home screen", () => {
  it("shows takings and open shifts only with report.view", async () => {
    open(["report.view"]);
    expect(await screen.findByRole("region", { name: "Today's takings" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Open shifts" })).toBeTruthy();
    cleanup();

    open([]);
    expect(await screen.findByRole("region", { name: "Refused actions" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Today's takings" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Unpaired terminals" })).toBeNull();
  });
});
