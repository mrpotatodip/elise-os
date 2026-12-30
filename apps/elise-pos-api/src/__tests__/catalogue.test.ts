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

const Created = z.object({ data: z.object({ id: z.uuid() }) });

const signedIn = async (tenant: Tenant, email: string) => {
  const signed = await test.signIn(email);
  await signed.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return signed;
};

const invalid = { status: 400, body: { data: null, error: { code: "VALIDATION_ERROR" } } };

const create = async (as: Session, path: string, body: Body) => {
  const answer = await as.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return Created.parse(answer.body).data.id;
};

// -----
// A category, a tax class and a product to hang SKUs on. The label keeps the
// names apart, because each is unique in the tenant.
// -----
const addProduct = async (as: Session, label: string) => {
  const categoryId = await create(as, "/pos/categories", { name: `${label} category` });
  const taxClassId = await create(as, "/pos/tax-classes", { key: label, name: `${label} tax` });
  const productId = await create(as, "/pos/products", { categoryId, name: `${label} product` });
  return { categoryId, taxClassId, productId, skus: `/pos/products/${productId}/skus` };
};

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  session = await signedIn(acme, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("a SKU", () => {
  it("stores its barcode, tax class, unit cost, flags and customer rule", async () => {
    const fee = await addProduct(session, "Fee");
    const sent = {
      code: "FEE-1",
      variant: "18 holes",
      barcode: "4800000000017",
      taxClassId: fee.taxClassId,
      unitCost: 12500,
      discountable: false,
      soldAlone: false,
      customerRule: "person",
    };
    const id = await create(session, fee.skus, sent);
    expect((await session.call("GET", `/pos/products/${fee.productId}`)).body).toMatchObject({
      data: { skus: [{ id, ...sent, openPrice: false, archived: false }] },
    });
  });

  it("is sold alone, discountable and for anyone, with no barcode or cost, unless it says otherwise", async () => {
    const pen = await addProduct(session, "Pen");
    await create(session, pen.skus, { code: "PEN-1", taxClassId: pen.taxClassId });
    expect((await session.call("GET", `/pos/products/${pen.productId}`)).body).toMatchObject({
      data: {
        skus: [{ barcode: null, unitCost: null, discountable: true, soldAlone: true, customerRule: "none" }],
      },
    });
  });

  it.each(["none", "any", "person"])("accepts the customer rule %s", async (customerRule) => {
    const item = await addProduct(session, `Rule ${customerRule}`);
    const body = { code: `RULE-${customerRule}`, taxClassId: item.taxClassId, customerRule };
    expect(await session.call("POST", item.skus, body)).toMatchObject({
      status: 201,
      body: { data: { customerRule } },
    });
  });

  it("is refused with any other customer rule", async () => {
    const item = await addProduct(session, "Organisation rule");
    const body = { code: "ORG-1", taxClassId: item.taxClassId, customerRule: "organisation" };
    expect(await session.call("POST", item.skus, body)).toMatchObject({
      status: 400,
      body: { data: null, error: { code: "VALIDATION_ERROR" } },
    });
  });

  it.each([125.5, -1, "12500"])("is refused at the edge with a unit cost of %s", async (unitCost) => {
    const item = await addProduct(session, `Cost ${unitCost}`);
    const body = { code: `COST-${unitCost}`, taxClassId: item.taxClassId, unitCost };
    expect(await session.call("POST", item.skus, body)).toMatchObject({
      status: 400,
      body: { data: null, error: { code: "VALIDATION_ERROR" } },
    });
    expect((await session.call("GET", `/pos/products/${item.productId}`)).body).toMatchObject({ data: { skus: [] } });
  });

  it("cannot take the barcode of another active SKU", async () => {
    const item = await addProduct(session, "Barcode");
    await create(session, item.skus, { code: "BAR-1", barcode: "111", taxClassId: item.taxClassId });
    const body = { code: "BAR-2", barcode: "111", taxClassId: item.taxClassId };
    expect(await session.call("POST", item.skus, body)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "BARCODE_TAKEN" } },
    });
  });
});

const addOn = async (as: Session, label: string) => {
  const product = await addProduct(as, label);
  const body = { code: label, taxClassId: product.taxClassId, soldAlone: false };
  return { ...product, skuId: await create(as, product.skus, body) };
};

describe("a modifier group", () => {
  it("keeps its picks and its choices in order, and is offered on a product", async () => {
    const rice = await addOn(session, "Rice");
    const egg = await addOn(session, "Egg");
    const meal = await addProduct(session, "Meal");
    const group = {
      name: "Add-ons",
      required: true,
      minPicks: 1,
      maxPicks: 2,
      choices: [{ skuId: rice.skuId }, { skuId: egg.skuId }],
    };
    const groupId = await create(session, "/pos/modifier-groups", group);
    expect((await session.call("GET", `/pos/modifier-groups/${groupId}`)).body).toMatchObject({
      data: { id: groupId, ...group },
    });
    expect(await session.call("PUT", `/pos/products/${meal.productId}/modifier-groups/${groupId}`, {})).toMatchObject({
      status: 200,
    });
    expect((await session.call("GET", `/pos/products/${meal.productId}`)).body).toMatchObject({
      data: { modifierGroupIds: [groupId] },
    });
  });

  it("is listed by name with its choices, and only to its own tenant", async () => {
    const shop = await test.addTenant("Listing", "listing@example.com");
    const writer = await signedIn(shop, "listing@example.com");
    const { skuId } = await addOn(writer, "Ice");
    const sugarId = await create(writer, "/pos/modifier-groups", { name: "Sugar", choices: [{ skuId }] });
    const iceId = await create(writer, "/pos/modifier-groups", { name: "Ice", maxPicks: 2, choices: [{ skuId }] });
    const choices = [{ id: expect.any(String), skuId }];
    expect(await writer.call("GET", "/pos/modifier-groups")).toMatchObject({
      status: 200,
      body: {
        data: [
          { id: iceId, name: "Ice", required: false, minPicks: 0, maxPicks: 2, choices },
          { id: sugarId, name: "Sugar", maxPicks: 1, choices },
        ],
      },
    });
    const listed = JSON.stringify((await session.call("GET", "/pos/modifier-groups")).body);
    expect(listed).not.toContain(iceId);
  });

  it.each([
    { rule: "optional with no minimum", required: false, minPicks: 0, maxPicks: 3 },
    { rule: "required with a minimum equal to the maximum", required: true, minPicks: 2, maxPicks: 2 },
  ])("accepts one that is $rule", async ({ rule, ...picks }) => {
    const item = await addOn(session, `Accepted ${rule}`);
    const body = { name: rule, ...picks, choices: [{ skuId: item.skuId }] };
    expect(await session.call("POST", "/pos/modifier-groups", body)).toMatchObject({ status: 201 });
  });

  it.each([
    { rule: "a minimum above the maximum", required: false, minPicks: 3, maxPicks: 2 },
    { rule: "a required group with no minimum", required: true, minPicks: 0, maxPicks: 2 },
    { rule: "a maximum of none", required: false, minPicks: 0, maxPicks: 0 },
    { rule: "a negative minimum", required: false, minPicks: -1, maxPicks: 2 },
    { rule: "a part of a pick", required: false, minPicks: 0, maxPicks: 1.5 },
  ])("is refused with $rule", async ({ rule, ...picks }) => {
    const item = await addOn(session, `Refused ${rule}`);
    const body = { name: rule, ...picks, choices: [{ skuId: item.skuId }] };
    expect(await session.call("POST", "/pos/modifier-groups", body)).toMatchObject(invalid);
  });
});

describe("an open-price SKU", () => {
  it("can be created in each category and is marked open-price", async () => {
    for (const label of ["Food", "Shop"]) {
      const misc = await addProduct(session, `Unlisted ${label}`);
      const body = { code: `OPEN-${label}`, taxClassId: misc.taxClassId, openPrice: true };
      await create(session, misc.skus, body);
      expect((await session.call("GET", `/pos/products/${misc.productId}`)).body).toMatchObject({
        data: { categoryId: misc.categoryId, skus: [{ code: `OPEN-${label}`, openPrice: true }] },
      });
    }
  });
});

describe("a catalogue change", () => {
  it("writes an audit row for every row it adds, naming the staff member", async () => {
    const audited = await test.addTenant("Ledger", "ledger@example.com");
    const writer = await signedIn(audited, "ledger@example.com");
    const sauce = await addOn(writer, "Sauce");
    const groupId = await create(writer, "/pos/modifier-groups", { name: "Sauce", choices: [{ skuId: sauce.skuId }] });
    await writer.call("PUT", `/pos/products/${sauce.productId}/modifier-groups/${groupId}`, {});
    await writer.call("PUT", `/pos/products/${sauce.productId}/modifier-groups/${groupId}`, { position: 2 });
    const rows = await test.query(sql`
      select table_name, action, staff_id, before ->> 'position' as was, after ->> 'position' as now
      from audit_log where tenant_id = ${audited.tenantId} and table_name like 'pos\_%' and staff_id is not null
      order by id`);
    const by = { staff_id: audited.managerId, was: null, now: null };
    expect(rows).toEqual([
      { ...by, table_name: "pos_categories", action: "insert" },
      { ...by, table_name: "pos_tax_classes", action: "insert" },
      { ...by, table_name: "pos_products", action: "insert" },
      { ...by, table_name: "pos_skus", action: "insert" },
      { ...by, table_name: "pos_modifier_groups", action: "insert" },
      { ...by, table_name: "pos_modifier_choices", action: "insert", now: "1" },
      { ...by, table_name: "pos_product_modifier_groups", action: "insert", now: "1" },
      { ...by, table_name: "pos_product_modifier_groups", action: "update", was: "1", now: "2" },
    ]);
  });
});

describe("another tenant's catalogue IDs answer not found", () => {
  const notFound = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };
  let theirs: Awaited<ReturnType<typeof addOn>> & { groupId: string };
  let mine: Awaited<ReturnType<typeof addOn>> & { groupId: string };

  const addCatalogue = async (as: Session, label: string) => {
    const item = await addOn(as, label);
    const body = { name: label, choices: [{ skuId: item.skuId }] };
    return { ...item, groupId: await create(as, "/pos/modifier-groups", body) };
  };

  beforeAll(async () => {
    const other = await test.addTenant("Elsewhere", "elsewhere@example.com");
    theirs = await addCatalogue(await signedIn(other, "elsewhere@example.com"), "Theirs");
    mine = await addCatalogue(session, "Mine");
  });

  it.each([
    { route: "GET a product", send: () => session.call("GET", `/pos/products/${theirs.productId}`) },
    { route: "GET a modifier group", send: () => session.call("GET", `/pos/modifier-groups/${theirs.groupId}`) },
    {
      route: "POST a product in their category",
      send: () => session.call("POST", "/pos/products", { categoryId: theirs.categoryId, name: "Stray" }),
    },
    {
      route: "POST a SKU on their product",
      send: () => session.call("POST", theirs.skus, { code: "STRAY-1", taxClassId: mine.taxClassId }),
    },
    {
      route: "POST a SKU with their tax class",
      send: () => session.call("POST", mine.skus, { code: "STRAY-2", taxClassId: theirs.taxClassId }),
    },
    {
      route: "POST a modifier group with their SKU",
      send: () => session.call("POST", "/pos/modifier-groups", { name: "Stray", choices: [{ skuId: theirs.skuId }] }),
    },
    {
      route: "PUT their modifier group on my product",
      send: () => session.call("PUT", `/pos/products/${mine.productId}/modifier-groups/${theirs.groupId}`, {}),
    },
    {
      route: "PUT my modifier group on their product",
      send: () => session.call("PUT", `/pos/products/${theirs.productId}/modifier-groups/${mine.groupId}`, {}),
    },
  ])("on $route", async ({ send }) => {
    expect(await send()).toEqual(notFound);
  });

  it.each([
    ["/pos/categories", "category"],
    ["/pos/tax-classes", "tax"],
  ])("and their rows are not in my list at %s", async (path, noun) => {
    const listed = JSON.stringify((await session.call("GET", path)).body);
    expect(listed).toContain(`Mine ${noun}`);
    expect(listed).not.toContain(`Theirs ${noun}`);
  });

  it("and leave no row behind", async () => {
    await session.call("POST", "/pos/modifier-groups", { name: "Half", choices: [{ skuId: theirs.skuId }] });
    const rows = await test.query(sql`select count(*)::int as rows from pos_modifier_groups where name = 'Half'`);
    expect(rows).toEqual([{ rows: 0 }]);
  });
});

describe("the catalogue of a tenant with the POS off", () => {
  it("answers that the module is off", async () => {
    const off = await test.addTenant("Unplugged", "unplugged@example.com");
    await test.query(sql`update tenant_modules set enabled = false where tenant_id = ${off.tenantId}`);
    const blocked = await signedIn(off, "unplugged@example.com");
    expect(await blocked.call("POST", "/pos/categories", { name: "Fees" })).toMatchObject({
      status: 403,
      body: { data: null, error: { code: "MODULE_OFF" } },
    });
  });
});

describe("a product", () => {
  it("has several SKUs", async () => {
    const shirt = await addProduct(session, "Shirt");
    const small = await create(session, shirt.skus, {
      code: "SHIRT-S",
      variant: "Small",
      taxClassId: shirt.taxClassId,
    });
    const large = await create(session, shirt.skus, {
      code: "SHIRT-L",
      variant: "Large",
      taxClassId: shirt.taxClassId,
    });
    expect((await session.call("GET", `/pos/products/${shirt.productId}`)).body).toMatchObject({
      data: {
        id: shirt.productId,
        categoryId: shirt.categoryId,
        name: "Shirt product",
        skus: [
          { id: large, code: "SHIRT-L", variant: "Large" },
          { id: small, code: "SHIRT-S", variant: "Small" },
        ],
      },
    });
  });

  it("cannot take a SKU code the tenant already uses", async () => {
    const cap = await addProduct(session, "Cap");
    const hat = await addProduct(session, "Hat");
    await create(session, cap.skus, { code: "HEAD-1", taxClassId: cap.taxClassId });
    expect(await session.call("POST", hat.skus, { code: "HEAD-1", taxClassId: hat.taxClassId })).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "SKU_CODE_TAKEN" } },
    });
  });

  it("can take a SKU code another tenant uses", async () => {
    const other = await test.addTenant("Codes", "codes@example.com");
    const theirs = await signedIn(other, "codes@example.com");
    const mine = await addProduct(session, "Mug");
    const same = await addProduct(theirs, "Mug");
    await create(session, mine.skus, { code: "MUG-1", taxClassId: mine.taxClassId });
    expect(await theirs.call("POST", same.skus, { code: "MUG-1", taxClassId: same.taxClassId })).toMatchObject({
      status: 201,
    });
  });
});
