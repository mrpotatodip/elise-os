import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardShift } from "../components/dashboard-shift.tsx";
import { DashboardStoreContext } from "../hooks/use-dashboard-store.ts";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(cleanup);

const SHIFT_ID = "01900000-0000-7000-8000-000000000004";
const HEADER_STORE = { id: "01900000-0000-7000-8000-000000000003", name: "Far Shop", timezone: "America/New_York" };

const open = () =>
  renderDashboard(
    <DashboardStoreContext value={HEADER_STORE}>
      <DashboardShift shiftId={SHIFT_ID} />
    </DashboardStoreContext>,
    new Map<string, Answer>([
      ["/api/me", me({ currency: "PHP" })],
      [
        `/api/pos/shifts/${SHIFT_ID}`,
        {
          id: SHIFT_ID,
          status: "open",
          businessDate: "2027-01-15",
          terminalCode: "S1",
          openedByName: "Cora",
          openedAt: "2027-01-15T02:00:00.000Z",
          timezone: "Asia/Manila",
          openingFloat: 50000,
        },
      ],
    ]),
  );

describe("a shift", () => {
  it("shows its times on its own store's clock, whatever store the header has", async () => {
    open();
    expect(await screen.findByText(/Jan 15, 2027.*10:00/u)).toBeTruthy();
  });

  it("shows money in the tenant's currency", async () => {
    open();
    expect(await screen.findByText("PHP 500.00")).toBeTruthy();
  });
});
