import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardBundleDialog } from "../components/dashboard-bundle-dialog.tsx";
import { me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(cleanup);

const ID = "01900000-0000-7000-8000-000000000006";
const SKU = {
  id: ID,
  productId: ID,
  code: "PACK-1",
  variant: "",
  barcode: null,
  taxClassId: ID,
  unitCost: null,
  customerRule: "none",
  discountable: true,
  soldAlone: true,
  openPrice: false,
  archived: false,
} as const;

describe("the bundle dialog", () => {
  it("puts focus on the first field once the form has loaded", async () => {
    renderDashboard(
      <DashboardBundleDialog sku={SKU} onClose={() => {}} />,
      new Map([["/api/me", me({ permissions: ["catalogue.manage"] })]]),
    );
    const first = await screen.findByRole("combobox", { name: "Component 1" });
    await waitFor(() => expect(document.activeElement).toBe(first));
  });
});
