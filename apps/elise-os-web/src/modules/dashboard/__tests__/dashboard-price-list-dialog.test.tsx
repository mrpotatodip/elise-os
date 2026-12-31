import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { PriceList } from "@repo/contracts";

import { DashboardPriceListDialog } from "../components/dashboard-price-list-dialog.tsx";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(cleanup);

const STANDARD: PriceList = {
  id: "01900000-0000-7000-8000-000000000005",
  name: "Standard",
  standard: true,
  priority: 0,
  active: true,
  archived: false,
  validFrom: null,
  validTo: null,
  days: ["mon"],
  window: null,
  storeIds: null,
};

describe("the standard price list", () => {
  it("is not saved without a name", async () => {
    renderDashboard(
      <DashboardPriceListDialog list={STANDARD} onClose={() => {}} />,
      new Map<string, Answer>([
        ["/api/me", me()],
        ["/api/stores", []],
      ]),
    );
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter a name")).toBeTruthy();
  });
});
