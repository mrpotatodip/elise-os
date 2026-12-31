import { focusManager } from "@tanstack/react-query";
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardBundleForm } from "../components/dashboard-bundle-form.tsx";
import { DashboardCustomers } from "../components/dashboard-customers.tsx";
import { DashboardModifierGroupDialog } from "../components/dashboard-modifier-group-dialog.tsx";
import { DashboardPriceCheck } from "../components/dashboard-price-check.tsx";
import { DashboardPriceRowDialog } from "../components/dashboard-price-row-dialog.tsx";
import { DashboardProductList } from "../components/dashboard-product-list.tsx";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
});

const refocus = () => {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
};

const ID = "01900000-0000-7000-8000-000000000006";
const PRODUCTS_PATH = "/api/pos/products?archived=false";

const LISTS = [
  {
    screen: "the product list",
    ui: <DashboardProductList />,
    path: PRODUCTS_PATH,
    data: [{ id: ID, categoryId: ID, name: "Kept Ball", archived: false, skus: [] }],
    row: "Kept Ball",
  },
  {
    screen: "the customer list",
    ui: <DashboardCustomers />,
    path: "/api/parties?role=customer&page=1",
    data: { items: [{ id: ID, kind: "person", name: "Kept Customer", archived: false }], total: 1 },
    row: "Kept Customer",
  },
];

const PICKERS = [
  { screen: "the price check", ui: <DashboardPriceCheck /> },
  {
    screen: "a new price",
    ui: <DashboardPriceRowDialog priceListId={ID} groups={[]} channels={[]} onClose={() => {}} />,
  },
  { screen: "a new bundle", ui: <DashboardBundleForm skuId={ID} onCancel={() => {}} /> },
  { screen: "a new modifier group", ui: <DashboardModifierGroupDialog onClose={() => {}} /> },
];

describe("a list whose next read fails", () => {
  it.each(LISTS)("$screen keeps its rows, says why and offers to try again", async ({ ui, path, data, row }) => {
    const answers = new Map<string, Answer>([
      ["/api/me", me()],
      [path, data],
    ]);
    renderDashboard(ui, answers);
    expect(await screen.findByText(row)).toBeTruthy();
    answers.delete(path);
    refocus();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByText(row)).toBeTruthy();
  });
});

describe("a product picker", () => {
  it.each(PICKERS)("of $screen says it is loading, then offers to try again", async ({ ui }) => {
    renderDashboard(ui, new Map<string, Answer>([["/api/me", me()]]));
    expect(screen.getByText("Loading…")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
