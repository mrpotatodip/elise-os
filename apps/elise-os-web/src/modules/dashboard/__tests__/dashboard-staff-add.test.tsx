import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardStaffAdd } from "../components/dashboard-staff-add.tsx";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(cleanup);

const STORE = { id: "01900000-0000-7000-8000-000000000003", name: "Harbour Shop", timezone: "Asia/Manila" };

const open = (allStores: boolean) =>
  renderDashboard(
    <DashboardStaffAdd stores={[STORE]} onClose={() => {}} />,
    new Map<string, Answer>([
      ["/api/me", me({ allStores })],
      ["/api/permission-roles", []],
    ]),
  );

describe("adding staff", () => {
  it("offers all stores to someone who reaches all stores", async () => {
    open(true);
    expect(await screen.findByRole("checkbox", { name: "All stores", checked: true })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: STORE.name })).toBeNull();
  });

  it("offers a store-limited manager only their stores, none picked yet", async () => {
    open(false);
    expect(await screen.findByRole("checkbox", { name: STORE.name, checked: false })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "All stores" })).toBeNull();
  });
});
