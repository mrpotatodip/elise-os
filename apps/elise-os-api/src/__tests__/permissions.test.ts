import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;
type Session = Awaited<ReturnType<TestApp["signIn"]>>;
type Body = Parameters<Session["call"]>[2];

let test: TestApp;
let acme: Tenant;
let session: Session;
let ids: Awaited<ReturnType<typeof addFixtures>>;

const Created = z.object({ data: z.object({ id: z.uuid() }) });

const create = async (path: string, body: Body) => {
  const answer = await session.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return Created.parse(answer.body).data.id;
};

const grant = (permissions: string) =>
  test.query(sql`update access_roles set permissions = ${permissions}::text[] where tenant_id = ${acme.tenantId}`);

const addFixtures = async () => {
  const categoryId = await create("/pos/categories", { name: "Fees" });
  const taxClassId = await create("/pos/tax-classes", { key: "vat", name: "Vat" });
  const productId = await create("/pos/products", { categoryId, name: "Fee" });
  const skuId = await create(`/pos/products/${productId}/skus`, { code: "FEE", taxClassId });
  const groupId = await create("/pos/modifier-groups", { name: "Extras", choices: [{ skuId }] });
  const listId = await create("/pos/price-lists", { name: "Promo", priority: 2 });
  return { categoryId, taxClassId, productId, skuId, groupId, listId };
};

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  session = await test.signIn("acme@example.com");
  await session.call("PUT", "/me/tenant", { tenantId: acme.tenantId });
  ids = await addFixtures();
});

afterAll(async () => {
  await test.close();
});

const catalogueWrites = [
  { route: "POST a category", send: () => session.call("POST", "/pos/categories", { name: "Other" }) },
  { route: "POST a tax class", send: () => session.call("POST", "/pos/tax-classes", { key: "x", name: "X" }) },
  {
    route: "POST a product",
    send: () => session.call("POST", "/pos/products", { categoryId: ids.categoryId, name: "Other" }),
  },
  {
    route: "POST a SKU",
    send: () =>
      session.call("POST", `/pos/products/${ids.productId}/skus`, { code: "OTHER", taxClassId: ids.taxClassId }),
  },
  {
    route: "POST a modifier group",
    send: () => session.call("POST", "/pos/modifier-groups", { name: "Other", choices: [{ skuId: ids.skuId }] }),
  },
  {
    route: "PUT a modifier group on a product",
    send: () => session.call("PUT", `/pos/products/${ids.productId}/modifier-groups/${ids.groupId}`, {}),
  },
  {
    route: "POST a bundle",
    send: () =>
      session.call("POST", `/pos/skus/${ids.skuId}/bundle`, {
        components: [{ skuId: ids.skuId, quantity: 1, pricing: "share" }],
      }),
  },
  {
    route: "PATCH a product",
    send: () => session.call("PATCH", `/pos/products/${ids.productId}`, { name: "Changed" }),
  },
  { route: "PATCH a SKU", send: () => session.call("PATCH", `/pos/skus/${ids.skuId}`, { variant: "Changed" }) },
];

const priceWrites = [
  {
    route: "POST a price list",
    send: () => session.call("POST", "/pos/price-lists", { name: "Other", priority: 2 }),
  },
  {
    route: "PATCH a price list",
    send: () => session.call("PATCH", `/pos/price-lists/${ids.listId}`, { name: "Changed" }),
  },
  {
    route: "POST a price row",
    send: () =>
      session.call("POST", `/pos/price-lists/${ids.listId}/price-rows`, {
        skuId: ids.skuId,
        price: 100,
        effectiveFrom: "2027-01-01",
      }),
  },
  { route: "POST a channel", send: () => session.call("POST", "/pos/channels", { key: "x", name: "X" }) },
];

const storeWrites = [
  {
    route: "PUT a holiday",
    send: () => session.call("PUT", `/stores/${acme.storeId}/holidays/2027-12-25`, { name: "Christmas" }),
  },
  {
    route: "DELETE a holiday",
    send: () => session.call("DELETE", `/stores/${acme.storeId}/holidays/2027-12-25`),
  },
  {
    route: "POST a tender type",
    send: () =>
      session.call("POST", "/pos/tender-types", {
        key: "cash",
        name: "Cash",
        kind: "cash",
        opensDrawer: true,
        needsReference: false,
        givesChange: true,
        takesTips: false,
      }),
  },
];

const importWrites = [
  {
    route: "POST an import",
    send: () =>
      session.call("POST", "/pos/imports", {
        kind: "catalogue",
        mode: "preview",
        effectiveFrom: "2027-01-01",
        csv: "sku_code,category,product\nA,B,C",
      }),
  },
];

const forbidden = { status: 403, body: { data: null, error: { code: "FORBIDDEN" } } };

describe("a role without the permission", () => {
  beforeAll(async () => {
    await grant("{}");
  });

  it.each([...catalogueWrites, ...priceWrites, ...storeWrites, ...importWrites])(
    "is refused on $route",
    async ({ send }) => {
      expect(await send()).toMatchObject(forbidden);
    },
  );

  it("can still read", async () => {
    expect(await session.call("GET", `/pos/products/${ids.productId}`)).toMatchObject({ status: 200 });
    expect(await session.call("GET", "/pos/price-lists")).toMatchObject({ status: 200 });
    expect(await session.call("GET", "/pos/modifier-groups")).toMatchObject({ status: 200 });
  });
});

describe("a role that manages only the catalogue", () => {
  beforeAll(async () => {
    await grant("{catalogue.manage}");
  });

  it.each([...priceWrites, ...storeWrites, ...importWrites])("is refused on $route", async ({ send }) => {
    expect(await send()).toMatchObject(forbidden);
  });
});

describe("a role that manages only prices", () => {
  beforeAll(async () => {
    await grant("{price.manage}");
  });

  it.each([...catalogueWrites, ...storeWrites, ...importWrites])("is refused on $route", async ({ send }) => {
    expect(await send()).toMatchObject(forbidden);
  });
});
