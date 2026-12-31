import {
  ProductListItemSchema,
  SkuChargeTypeBodySchema,
  type ProductListItem,
  type SkuChargeType,
} from "@repo/contracts";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { chooseOption } from "#/components/ui/__tests__/choose-option";
import { DashboardProvider } from "#/modules/dashboard";

import { GolfChargeTypes } from "../components/golf-charge-types.tsx";

afterEach(cleanup);

const SKU = "01900000-0000-7000-8000-000000000011";

const PRODUCT: ProductListItem = ProductListItemSchema.parse({
  id: "01900000-0000-7000-8000-000000000010",
  name: "Green fee",
  categoryId: "01900000-0000-7000-8000-000000000012",
  skus: [
    {
      id: SKU,
      productId: "01900000-0000-7000-8000-000000000010",
      code: "GF18",
      variant: "18 holes",
      barcode: null,
      taxClassId: "01900000-0000-7000-8000-000000000013",
      unitCost: null,
      discountable: true,
      soldAlone: true,
      openPrice: false,
      customerRule: "none",
      noStandardPrice: false,
      archived: false,
    },
  ],
});

const fakeChargeTypes = () => {
  const data: SkuChargeType[] = [];
  const send: typeof fetch = async (input, init) => {
    const { pathname, searchParams } = new URL(String(input), "http://web.localhost");
    if (pathname === "/api/pos/products") {
      const products = searchParams.get("archived") === "false" ? [PRODUCT] : [];
      return Response.json({ data: products, error: null });
    }
    if (init?.method === "PATCH") {
      const { chargeType } = SkuChargeTypeBodySchema.parse(JSON.parse(String(init.body)));
      const skuId = pathname.split("/").at(-1) ?? "";
      const at = data.findIndex((each) => each.skuId === skuId);
      if (at !== -1) data.splice(at, 1);
      if (chargeType !== null) data.push({ skuId, chargeType });
      return Response.json({ data: { skuId, chargeType }, error: null });
    }
    return Response.json({ data, error: null });
  };
  return { data, send };
};

describe("golf charge types in the dashboard", () => {
  it("marks a SKU as a golf fee and clears it again", async () => {
    const { data, send } = fakeChargeTypes();
    const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
    render(
      <RouterContextProvider router={router}>
        <DashboardProvider send={send}>
          <GolfChargeTypes send={send} />
        </DashboardProvider>
      </RouterContextProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Set golf charge" }));
    await chooseOption(screen.getByRole("combobox", { name: "SKU" }), "GF18: Green fee 18 holes");
    await chooseOption(screen.getByRole("combobox", { name: "Golf charge" }), "Green fee");
    fireEvent.click(screen.getByRole("button", { name: "Set charge" }));
    fireEvent.click(await screen.findByRole("button", { name: "Clear Green fee 18 holes" }));
    expect(data).toEqual([{ skuId: SKU, chargeType: "green" }]);

    fireEvent.click(await screen.findByRole("button", { name: "Clear golf charge" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Clear Green fee 18 holes" })).toBeNull());
    expect(data).toEqual([]);
  });
});
