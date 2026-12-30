import { SyncActionListSchema, TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, make, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { addStaff, addStore, NOT_FOUND, send } from "./terminal-harness.ts";

const CopySchema = z.object({ data: TerminalCopySchema });
const ActionsSchema = z.object({ data: SyncActionListSchema });

// -----
// A bigint arrives as a string or a number, by the driver.
// -----
const RowsSchema = z.array(z.record(z.string(), z.union([z.enum(["sale", "deposit"]), z.coerce.number()])));

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme");
});

afterAll(async () => {
  await test.close();
});

describe("a batch of queued commands", () => {
  it("applies in the order sent, and answers each one", async () => {
    const till = await newTill(test, acme);
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const line = till.line(orderId);
    const lost = till.line(till.id());
    const second = till.line(orderId, { quantity: 2 });
    expect(await till.sync(open, line, lost, second)).toEqual([
      sent(open),
      sent(line),
      refused(lost, "NOT_FOUND"),
      sent(second),
    ]);
    expect(await till.read(orderId)).toMatchObject({ total: 3000, version: 3, openedAt: open.at });
  });

  it("changes nothing and answers the same when it is sent again", async () => {
    const till = await newTill(test, acme);
    const [orderId, shiftId] = [till.id(), till.id()];
    const batch = [
      till.openShift(shiftId),
      till.openOrder(orderId),
      till.line(orderId),
      till.line(till.id()),
      till.sale(shiftId, orderId, 1500),
    ];
    const first = await till.sync(...batch);
    const before = await till.read(orderId);
    const credits = () => test.query(sql`select id from pos_store_credit_movements`);
    const issued = (await credits()).length;
    expect(await till.sync(...batch)).toEqual(first);
    expect(await till.read(orderId)).toEqual(before);
    expect(await credits()).toHaveLength(issued);
  });
});

describe("every queued command", () => {
  it("is applied as its online route applies it", async () => {
    const business = await newBusiness(test, "Fern");
    const { manager, skuId, taxClassId, listId } = business;
    const categoryId = await make(manager, "/pos/categories", { name: "Sets" });
    const productId = await make(manager, "/pos/products", { categoryId, name: "Set" });
    const setId = await make(manager, `/pos/products/${productId}/skus`, { code: "SET", taxClassId });
    const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, {
      skuId: setId,
      price: 1800,
      effectiveFrom: "2026-01-01",
    });
    const parts = { components: [{ skuId, quantity: 2, pricing: "share" }], allOrNothing: false };
    expect(await manager.call("POST", `/pos/skus/${setId}/bundle`, parts)).toMatchObject({ status: 201 });
    const till = await newTill(test, business);
    const [shiftId, groupId, first, second] = [till.id(), till.id(), till.id(), till.id()];
    const [lineId, splitId, partId] = [till.id(), till.id(), till.id()];
    const sold = { id: partId, skuId, quantity: 2, standardPrice: 1000, unitPrice: 900, priceRowId };
    const batch = [
      till.openShift(shiftId),
      till.command("order_group.create", { body: { id: groupId, name: "Flight" } }),
      till.openOrder(first, {}, { orderGroupId: groupId }),
      till.openOrder(second),
      till.line(first, { id: lineId, quantity: 2 }),
      till.command("order.split_line", {
        orderId: first,
        lineId,
        body: { version: 2, newLineId: splitId, quantity: 1 },
      }),
      till.command("order.move_line", { orderId: first, lineId: splitId, body: { version: 3, toOrderId: second } }),
      till.command("order.void_line", { orderId: first, lineId, body: { version: 4, reason: "Wrong" } }),
      till.command("order.sell_bundle", {
        orderId: first,
        body: {
          id: till.id(),
          skuId: setId,
          quantity: 1,
          priceDataVersion: 1_000_000,
          lines: [{ ...sold, pricing: "share", net: 1800 }],
        },
      }),
      till.command("payment.record", {
        shiftId,
        body: {
          id: till.id(),
          kind: "paid_in",
          tenderTypeId: business.cash,
          amount: 200,
          reason: "Change",
          payeeCategory: "bank",
        },
      }),
    ];
    expect(await till.sync(...batch)).toEqual(batch.map((command) => sent(command)));
    expect(await till.read(first)).toMatchObject({ total: 1800, orderGroupId: groupId });
    expect(await till.read(second)).toMatchObject({ total: 1000 });
  });

  it("records a payment in the open shift, flagged, when the shift it names was refused", async () => {
    const till = await newTill(test, acme);
    const [shiftId, refusedShift, orderId] = [till.id(), till.id(), till.id()];
    const again = till.openShift(refusedShift);
    const payment = till.sale(refusedShift, orderId, 1000);
    const [, , , second, paid] = await till.sync(
      till.openShift(shiftId),
      till.openOrder(orderId),
      till.line(orderId),
      again,
      payment,
    );
    expect(second).toEqual(refused(again, "SHIFT_ALREADY_OPEN"));
    expect(paid).toEqual(sent(payment, ["SHIFT_MISSING"]));
  });
});

describe("a refused command", () => {
  it("is a state change made from an old version of the order", async () => {
    const till = await newTill(test, acme);
    const orderId = till.id();
    await till.sync(till.openOrder(orderId), till.line(orderId));
    const voided = till.command("order.void", { orderId, body: { version: 1, reason: "Left" } });
    expect(await till.sync(voided)).toEqual([refused(voided, "ORDER_VERSION_STALE")]);
    expect((await till.read(orderId)).status).toBe("open");
  });

  it("is a line priced on a price data version older than the device's last sync", async () => {
    const till = await newTill(test, acme);
    const copy = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    const { version } = CopySchema.parse(copy.body).data.prices;
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const old = till.line(orderId, { priceDataVersion: version - 1 });
    const current = till.line(orderId, { priceDataVersion: version });
    const answer = await send(
      test,
      "POST",
      "/terminal/sync",
      { heldPriceVersion: version, commands: [open, old, current] },
      till.headers,
    );
    expect(answer).toMatchObject({
      body: { data: [sent(open), refused(old, "PRICE_DATA_STALE"), sent(current)] },
    });
  });

  it("is not a line from an older copy when the newer one never reached the device", async () => {
    const till = await newTill(test, acme);
    const copy = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    const { version } = CopySchema.parse(copy.body).data.prices;
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const line = till.line(orderId, { priceDataVersion: version - 1 });
    expect(await till.sync(open, line)).toEqual([sent(open), sent(line)]);
  });

  it("is an action signed by staff ended before it, while one signed before the end is sent", async () => {
    const till = await newTill(test, acme);
    const leaver = await addStaff(acme.manager, acme.tenant, "Lee", [acme.tenant.storeId]);
    const endedAt = "2027-01-15T01:00:00.000Z";
    await test.query(sql`update party_staff set status = 'ended', ended_at = ${endedAt}, pin_verifier = null
      where party_id = ${leaver}`);
    const [early, late] = [till.id(), till.id()];
    const before = till.openOrder(early, { staffId: leaver, at: "2027-01-15T00:59:00.000Z" });
    const after = till.openOrder(late, { staffId: leaver });
    expect(await till.sync(before, after)).toEqual([sent(before), refused(after, "STAFF_ENDED")]);
  });

  it("is a customer added under another command's ID, and the rest of the batch is sent", async () => {
    const till = await newTill(test, acme);
    const orderId = till.id();
    const open = till.openOrder(orderId);
    await till.sync(open);
    const voided = await send(
      test,
      "PATCH",
      `/terminal/orders/${orderId}`,
      { commandId: till.id(), version: 1, status: "void", reason: "Left" },
      await till.signedInHeaders(),
    );
    expect(voided).toMatchObject({ status: 200 });
    const [used] = await test.query(
      sql`select command_id from tenant_commands where tenant_id = ${acme.tenant.tenantId} order by at desc limit 1`,
    );
    const taken = till.command(
      "customer.add",
      { body: { partyId: till.id(), name: "Ana" } },
      {
        commandId: z.uuid().parse(used?.["command_id"]),
      },
    );
    const next = till.openOrder(till.id());
    expect(await till.sync(taken, next)).toEqual([refused(taken, "COMMAND_ID_TAKEN"), sent(next)]);
  });

  it("is one the database cannot store, and the rest of the batch is sent", async () => {
    const till = await newTill(test, acme);
    const broken = till.command("customer.add", { body: { partyId: till.id(), name: "An\u0000a" } });
    const next = till.openOrder(till.id());
    expect(await till.sync(broken, next)).toEqual([refused(broken, "COMMAND_FAILED"), sent(next)]);
  });

  it("is an action signed by staff of another store", async () => {
    const till = await newTill(test, acme);
    const elsewhere = await addStaff(acme.manager, acme.tenant, "Ed", [await addStore(test, acme.tenant)]);
    const open = till.openOrder(till.id(), { staffId: elsewhere });
    expect(await till.sync(open)).toEqual([refused(open, "STAFF_NOT_ALLOWED")]);
  });
});

describe("a queued line", () => {
  it("for an order paid meanwhile goes on a linked order, flagged", async () => {
    const till = await newTill(test, acme);
    const [orderId, shiftId] = [till.id(), till.id()];
    await till.sync(till.openShift(shiftId), till.openOrder(orderId), till.line(orderId));
    await till.sync(till.sale(shiftId, orderId, 1000));
    const late = till.line(orderId);
    expect(await till.sync(late)).toEqual([sent(late, ["LINKED_ORDER"])]);
    expect(await till.read(orderId)).toMatchObject({ status: "paid", total: 1000 });
    const linked = await test.query(sql`select number, status from pos_orders where linked_order_id = ${orderId}`);
    expect(linked).toMatchObject([{ status: "open" }]);
  });

  it("priced on data the device had not synced keeps its snapshot and is flagged", async () => {
    const business = await newBusiness(test, "Bolt");
    const till = await newTill(test, business);
    const copy = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    const { version } = CopySchema.parse(copy.body).data.prices;
    await make(business.manager, `/pos/price-lists/${business.listId}/price-rows`, {
      skuId: business.skuId,
      price: 1200,
      effectiveFrom: "2027-01-01",
    });
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const line = till.line(orderId, { priceDataVersion: version });
    expect(await till.sync(open, line)).toEqual([sent(open), sent(line, ["PRICE_NOT_SYNCED"])]);
    expect((await till.read(orderId)).lines).toMatchObject([
      { unitPrice: 1000, standardPrice: 1000, net: 1000, priceDataVersion: version },
    ]);
  });
});

describe("a sale made before the catalogue changed", () => {
  it.each([
    ["archived", sql`archived = true`, "SKU_ARCHIVED"],
    ["made an add-on only", sql`sold_alone = false`, "SKU_NOT_SOLD_ALONE"],
    ["given a customer rule", sql`customer_rule = 'person'`, "CUSTOMER_REQUIRED"],
  ])("stands, flagged, when the SKU was %s", async (_, change, flag) => {
    const business = await newBusiness(test, flag.replaceAll("_", "-"));
    const till = await newTill(test, business);
    const orderId = till.id();
    const [open, line] = [till.openOrder(orderId), till.line(orderId)];
    await test.query(sql`update pos_skus set ${change} where id = ${business.skuId}`);
    expect(await till.sync(open, line)).toEqual([sent(open), sent(line, [flag])]);
    expect(await till.read(orderId)).toMatchObject({ total: 1000 });
  });

  it("stands, flagged once, when the SKU's product was archived", async () => {
    const business = await newBusiness(test, "Retired");
    const till = await newTill(test, business);
    const orderId = till.id();
    const [open, line] = [till.openOrder(orderId), till.line(orderId)];
    await test.query(sql`update pos_products set archived = true where tenant_id = ${business.tenant.tenantId}`);
    expect(await till.sync(open, line)).toEqual([sent(open), sent(line, ["SKU_ARCHIVED"])]);
    expect(await till.read(orderId)).toMatchObject({ total: 1000 });
  });

  it("keeps a modifier choice whose product was archived, flagged", async () => {
    const business = await newBusiness(test, "Sided");
    const { manager, skuId, taxClassId, listId } = business;
    const categoryId = await make(manager, "/pos/categories", { name: "Sides" });
    const sideProduct = await make(manager, "/pos/products", { categoryId, name: "Side" });
    const side = await make(manager, `/pos/products/${sideProduct}/skus`, {
      code: "SIDE",
      taxClassId,
      soldAlone: false,
    });
    const sidePrice = { skuId: side, price: 100, effectiveFrom: "2026-01-01" };
    const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, sidePrice);
    const groupId = await make(manager, "/pos/modifier-groups", {
      name: "Sides",
      required: false,
      minPicks: 0,
      maxPicks: 1,
      choices: [{ skuId: side }],
    });
    const [{ product_id: productId } = {}] = await test.query(sql`select product_id from pos_skus where id = ${skuId}`);
    await manager.call("PUT", `/pos/products/${String(productId)}/modifier-groups/${groupId}`, {});
    const [{ id: choiceId } = {}] = await test.query(
      sql`select id from pos_modifier_choices where modifier_group_id = ${groupId}`,
    );
    const till = await newTill(test, business);
    const orderId = till.id();
    const picked = { choiceId: String(choiceId), standardPrice: 100, unitPrice: 100, priceRowId };
    const [open, line] = [till.openOrder(orderId), till.line(orderId, { modifiers: [picked] })];
    await test.query(sql`update pos_products set archived = true where id = ${sideProduct}`);
    expect(await till.sync(open, line)).toEqual([sent(open), sent(line, ["SKU_ARCHIVED"])]);
    expect(await till.read(orderId)).toMatchObject({ total: 1100 });
  });

  it("keeps a typed price, flagged, after the SKU stopped being open price", async () => {
    const business = await newBusiness(test, "Typed");
    const till = await newTill(test, business);
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const typed = till.line(orderId, { priceRowId: null, unitPrice: 750, standardPrice: 750, note: "Odd item" });
    expect(await till.sync(open, typed)).toEqual([sent(open), sent(typed, ["PRICE_NOT_OPEN"])]);
    expect(await till.read(orderId)).toMatchObject({ total: 750 });
  });

  it("keeps a bundle whose part was archived, flagged", async () => {
    const business = await newBusiness(test, "Packed");
    const { manager, skuId, taxClassId, listId } = business;
    const categoryId = await make(manager, "/pos/categories", { name: "Sets" });
    const productId = await make(manager, "/pos/products", { categoryId, name: "Set" });
    const setId = await make(manager, `/pos/products/${productId}/skus`, { code: "SET", taxClassId });
    const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, {
      skuId: setId,
      price: 1800,
      effectiveFrom: "2026-01-01",
    });
    const parts = { components: [{ skuId, quantity: 2, pricing: "share" }], allOrNothing: false };
    expect(await manager.call("POST", `/pos/skus/${setId}/bundle`, parts)).toMatchObject({ status: 201 });
    const till = await newTill(test, business);
    const orderId = till.id();
    const part = { id: till.id(), skuId, quantity: 2, standardPrice: 1000, unitPrice: 900, priceRowId };
    const open = till.openOrder(orderId);
    const sold = till.command("order.sell_bundle", {
      orderId,
      body: {
        id: till.id(),
        skuId: setId,
        quantity: 1,
        priceDataVersion: 1_000_000,
        lines: [{ ...part, pricing: "share", net: 1800 }],
      },
    });
    await test.query(sql`update pos_skus set archived = true where id = ${skuId}`);
    expect(await till.sync(open, sold)).toEqual([sent(open), sent(sold, ["SKU_ARCHIVED"])]);
    expect(await till.read(orderId)).toMatchObject({ total: 1800 });
  });
});

describe("money taken offline", () => {
  it("for an order another terminal paid is recorded in its shift and issued as store credit", async () => {
    const [first, second] = [await newTill(test, acme), await newTill(test, acme)];
    const [orderId, shiftId, otherShift] = [first.id(), first.id(), first.id()];
    await first.sync(first.openShift(shiftId), first.openOrder(orderId), first.line(orderId));
    await second.sync(second.openShift(otherShift), second.sale(otherShift, orderId, 1000));
    const late = first.sale(shiftId, orderId, 1000, { tendered: 1500 });
    expect(await first.sync(late)).toEqual([sent(late, ["PAYMENT_UNALLOCATED"])]);
    const recorded = await test.query(sql`
      select p.kind, p.amount, p.tendered, p.change,
        coalesce((select sum(a.amount) from pos_allocations a where a.payment_id = p.id), 0) as allocated,
        coalesce((select sum(m.amount) from pos_store_credit_movements m where m.payment_id = p.id), 0) as credited
      from pos_payments p where p.shift_id = ${shiftId}`);
    expect(RowsSchema.parse(recorded)).toEqual([
      { kind: "deposit", amount: 1000, tendered: 1500, change: 500, allocated: 0, credited: 1000 },
    ]);
    const issued = await test.query(sql`select source, holder_id from pos_store_credits where id in
      (select store_credit_id from pos_store_credit_movements where payment_id in
        (select id from pos_payments where shift_id = ${shiftId}))`);
    expect(issued).toEqual([{ source: "overpayment", holder_id: null }]);
    expect(await first.read(orderId)).toMatchObject({ status: "paid", total: 1000 });
  });

  it("splits into a sale and a deposit for the order's customer, and counts in the drawer", async () => {
    const till = await newTill(test, acme);
    const [orderId, shiftId, partyId] = [till.id(), till.id(), till.id()];
    const customer = till.command("customer.add", { body: { partyId, name: "Ana" } });
    const withCustomer = till.openOrder(orderId, {}, { customerId: partyId });
    const payment = till.sale(shiftId, orderId, 1500);
    const batch = [till.openShift(shiftId), customer, withCustomer, till.line(orderId), payment];
    expect(await till.sync(...batch)).toEqual([
      ...batch.slice(0, 4).map((command) => sent(command)),
      sent(payment, ["PAYMENT_UNALLOCATED"]),
    ]);
    const rows = await test.query(sql`
      select kind, amount, tendered, change from pos_payments where shift_id = ${shiftId} order by amount`);
    expect(RowsSchema.parse(rows)).toEqual([
      { kind: "deposit", amount: 500, tendered: 500, change: 0 },
      { kind: "sale", amount: 1000, tendered: 1000, change: 0 },
    ]);
    const holder = await test.query(sql`select holder_id from pos_store_credits where holder_id = ${partyId}`);
    expect(holder).toHaveLength(1);
    const close = till.command("shift.close", { shiftId, body: { countedCash: 1500, reason: "Count" } });
    expect(await till.sync(close)).toEqual([sent(close)]);
    const closed = await test.query(sql`select expected_cash from pos_shifts where id = ${shiftId}`);
    expect(RowsSchema.parse(closed)).toEqual([{ expected_cash: 1500 }]);
  });

  it("is recorded and flagged even when its signer had ended", async () => {
    const till = await newTill(test, acme);
    const leaver = await addStaff(acme.manager, acme.tenant, "Lou", [acme.tenant.storeId]);
    const [orderId, shiftId] = [till.id(), till.id()];
    await till.sync(till.openShift(shiftId), till.openOrder(orderId), till.line(orderId));
    await test.query(sql`update party_staff set status = 'ended', ended_at = '2027-01-15T01:00:00Z',
      pin_verifier = null where party_id = ${leaver}`);
    const payment = till.sale(shiftId, orderId, 1000, {}, { staffId: leaver });
    expect(await till.sync(payment)).toEqual([sent(payment, ["STAFF_ENDED"])]);
    expect((await till.read(orderId)).status).toBe("paid");
  });
});

describe("refused and flagged actions", () => {
  it("are listed for their store until resolved, and resolving needs a note", async () => {
    const business = await newBusiness(test, "Coda");
    const till = await newTill(test, business);
    const { manager, tenant } = business;
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const lost = till.line(till.id());
    await till.sync(open, till.line(orderId), lost);
    const path = `/pos/stores/${tenant.storeId}/sync-actions`;
    const listed = async () => ActionsSchema.parse((await manager.call("GET", path)).body).data;
    expect(await listed()).toMatchObject([
      {
        commandId: lost.commandId,
        type: "order.add_line",
        outcome: "refused",
        code: "NOT_FOUND",
        flags: [],
        staffId: business.cashier,
        terminalId: till.terminal.id,
        command: { commandId: lost.commandId },
      },
    ]);
    const resolve = (note?: string) =>
      manager.call("PATCH", `/pos/sync-actions/${lost.commandId}`, { status: "resolved", ...(note && { note }) });
    expect(await resolve()).toMatchObject({ status: 400 });
    expect(await resolve("  ")).toMatchObject({ status: 400 });
    expect(await resolve("Added again by hand")).toMatchObject({
      status: 200,
      body: { data: { note: "Added again by hand", resolvedBy: tenant.managerId } },
    });
    expect(await listed()).toEqual([]);
    expect(await resolve("Twice")).toMatchObject(NOT_FOUND);
    expect(
      await manager.call("PATCH", `/pos/sync-actions/${open.commandId}`, { status: "resolved", note: "No" }),
    ).toMatchObject(NOT_FOUND);
  });

  it("are not found by another tenant", async () => {
    const till = await newTill(test, acme);
    const lost = till.line(till.id());
    await till.sync(lost);
    const other = await newBusiness(test, "Dune");
    expect(await other.manager.call("GET", `/pos/stores/${acme.tenant.storeId}/sync-actions`)).toMatchObject(NOT_FOUND);
    const resolve = { status: "resolved", note: "Mine now" };
    expect(await other.manager.call("PATCH", `/pos/sync-actions/${lost.commandId}`, resolve)).toMatchObject(NOT_FOUND);
  });
});

describe("a terminal's batch", () => {
  it("is refused once the terminal is revoked", async () => {
    const till = await newTill(test, acme);
    await acme.manager.call("PATCH", `/terminals/${till.terminal.id}`, { status: "revoked" });
    const answer = await till.post([till.openOrder(till.id())]);
    expect(answer).toMatchObject({ status: 401, body: { data: null, error: { code: "UNAUTHORIZED" } } });
  });

  it("reaches no order, staff or shift of another store or tenant", async () => {
    const annex = await addStore(test, acme.tenant);
    const [here, there] = [await newTill(test, acme), await newTill(test, acme, annex)];
    const floater = await addStaff(acme.manager, acme.tenant, "Flo", null);
    const orderId = there.id();
    await there.sync(there.openOrder(orderId, { staffId: floater }));
    const other = await newBusiness(test, "Echo");
    const otherTill = await newTill(test, other);
    const [theirs, shiftId] = [otherTill.id(), otherTill.id()];
    await otherTill.sync(otherTill.openShift(shiftId), otherTill.openOrder(theirs));
    const storeLine = here.line(orderId);
    const tenantLine = here.line(theirs);
    const tenantStaff = here.openOrder(here.id(), { staffId: other.cashier });
    expect(await here.sync(storeLine, tenantLine, tenantStaff)).toEqual([
      refused(storeLine, "NOT_FOUND"),
      refused(tenantLine, "NOT_FOUND"),
      refused(tenantStaff, "STAFF_NOT_ALLOWED"),
    ]);
    expect((await otherTill.read(theirs)).lines).toEqual([]);
  });
});
