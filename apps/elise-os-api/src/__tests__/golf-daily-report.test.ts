import { TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, make, newBusiness, newTill, sent } from "./sync-harness.ts";
import { addStaff, NOT_FOUND, send } from "./terminal-harness.ts";

let test: TestApp;

const DATE = "2027-01-15";

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

const report = (business: Business, date: string = DATE, storeId: string = business.tenant.storeId) =>
  business.manager.call("GET", `/golf/stores/${storeId}/daily-report?date=${date}`);

type Till = Awaited<ReturnType<typeof newTill>>;

async function sendAll(till: Till, ...commands: Parameters<typeof till.sync>) {
  expect(await till.sync(...commands)).toMatchObject(commands.map(() => ({ outcome: "sent" })));
}

const linkedOrderOf = async (till: Till) => {
  const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
  const { openOrders } = z.object({ data: TerminalCopySchema }).parse(answer.body).data;
  return z.uuid().parse(openOrders.find((order) => order.linkedOrderId !== null)?.id);
};

// -----
// A till with a shift open, and passports opened on it, each for its own player.
// -----
const desk = async (business: Business) => {
  const till = await newTill(test, business);
  const shiftId = till.id();
  await sendAll(till, till.openShift(shiftId));
  let count = 0;
  const passport = async (serial: string, envelope: Record<string, string> = {}) => {
    count += 1;
    const id = till.id();
    const playerId = till.id();
    const tail = String(count).padStart(3, "0");
    const number = `${till.terminal.code}-00${tail}`;
    const passportNumber = `270115-${till.terminal.code}-${tail}`;
    const body = { id, number, playerId, passportNumber, paperSerial: serial, bagDropId: null };
    await sendAll(
      till,
      till.command("customer.add", { body: { partyId: playerId, name: `Player ${serial}` } }, envelope),
      till.command("golf.open_passport", { body }, envelope),
    );
    return { id, passportNumber };
  };
  return { till, shiftId, passport };
};

describe("the passports of a day", () => {
  it("show their serial, number, check-in staff and check-out staff", async () => {
    const acme = await newBusiness(test, "Acme", ["pos", "golf"]);
    const dina = await addStaff(acme.manager, acme.tenant, "Dina", [acme.tenant.storeId]);
    const { till, shiftId, passport } = await desk(acme);
    const paid = await passport("A-1");
    const open = await passport("A-2", { staffId: dina });
    await passport("A-0", { at: "2027-01-14T02:00:00.000Z" });
    await sendAll(till, till.line(paid.id), till.sale(shiftId, paid.id, 1000, {}, { staffId: dina }));

    expect(await report(acme)).toMatchObject({
      status: 200,
      body: {
        data: {
          date: DATE,
          passports: [
            {
              orderId: paid.id,
              paperSerial: "A-1",
              number: paid.passportNumber,
              playerName: "Player A-1",
              status: "paid",
              checkedInBy: "Cora",
              checkedOutBy: "Dina",
            },
            { orderId: open.id, paperSerial: "A-2", status: "open", checkedInBy: "Dina", checkedOutBy: null },
          ],
        },
      },
    });
  });

  it("are checked out by who took the last payment, once no linked order is open", async () => {
    const acme = await newBusiness(test, "Linked", ["pos", "golf"]);
    const dina = await addStaff(acme.manager, acme.tenant, "Dina", [acme.tenant.storeId]);
    const { till, shiftId, passport } = await desk(acme);
    const { id } = await passport("L-1");
    await sendAll(till, till.line(id), till.sale(shiftId, id, 1000));
    const later = till.line(id);
    expect(await till.sync(later)).toEqual([sent(later, ["LINKED_ORDER"])]);
    const checkedOutBy = async () => (await report(acme)).body;
    expect(await checkedOutBy()).toMatchObject({ data: { passports: [{ checkedOutBy: null }] } });

    const linked = await linkedOrderOf(till);
    await sendAll(till, till.sale(shiftId, linked, 1000, {}, { staffId: dina, at: "2027-01-15T06:00:00.000Z" }));
    expect(await checkedOutBy()).toMatchObject({ data: { passports: [{ checkedOutBy: "Dina" }] } });
  });
});

describe("the rounds not ended", () => {
  it("lists the day's rounds that are checked in or started, paid or not", async () => {
    const acme = await newBusiness(test, "Rounds", ["pos", "golf"]);
    const caddie = await acme.manager.call("POST", "/golf/caddies", { name: "Cai", number: "7" });
    const caddieId = z.object({ data: z.object({ id: z.uuid() }) }).parse(caddie.body).data.id;
    const { till, shiftId, passport } = await desk(acme);
    const waiting = await passport("R-1");
    const out = await passport("R-2");
    const done = await passport("R-3");
    const gone = await passport("R-4");
    const round = (orderId: string, state: string) => till.command("golf.set_round", { orderId, body: { state } });
    const choose = (orderId: string) => till.command("golf.set_caddie", { orderId, body: { caddieId } });
    await sendAll(
      till,
      choose(out.id),
      round(out.id, "started"),
      choose(done.id),
      round(done.id, "started"),
      round(done.id, "finished"),
      round(gone.id, "cancelled"),
      till.line(out.id),
      till.sale(shiftId, out.id, 1000),
    );

    expect((await report(acme)).body).toMatchObject({
      data: {
        roundsNotEnded: [
          { orderId: waiting.id, paperSerial: "R-1", playerName: "Player R-1", roundState: "checked_in" },
          { orderId: out.id, paperSerial: "R-2", roundState: "started" },
        ],
      },
    });
  });
});

const feeSku = async (business: Business, code: string, chargeType: "caddie" | "green") => {
  const { manager, taxClassId, listId } = business;
  const categoryId = await make(manager, "/pos/categories", { name: `Fees ${code}` });
  const productId = await make(manager, "/pos/products", { categoryId, name: code });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code, taxClassId });
  const price = { skuId, price: 1000, effectiveFrom: "2026-01-01" };
  const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, price);
  expect(await manager.call("PATCH", `/golf/skus/${skuId}`, { chargeType })).toMatchObject({ status: 200 });
  return { skuId, priceRowId };
};

const addCaddie = async (business: Business, name: string, number: string) =>
  make(business.manager, "/golf/caddies", { name, number });

describe("the caddie fees of a day", { timeout: 30_000 }, () => {
  it("total by the round's caddie, from the day's active lines sold as a caddie fee", async () => {
    const acme = await newBusiness(test, "Fees", ["pos", "golf"]);
    const caddieFee = await feeSku(acme, "CF", "caddie");
    const green = await feeSku(acme, "GF", "green");
    const [cai, ben] = [await addCaddie(acme, "Cai", "2"), await addCaddie(acme, "Ben", "1")];
    const { till, shiftId, passport } = await desk(acme);
    const [first, second, none] = [await passport("F-1"), await passport("F-2"), await passport("F-3")];
    const wrong = till.id();
    const moved = till.id();
    const choose = (orderId: string, caddieId: string) =>
      till.command("golf.set_caddie", { orderId, body: { caddieId } });
    const fee = (orderId: string, over: Record<string, string | number> = {}) =>
      till.line(orderId, { ...caddieFee, ...over });
    await sendAll(
      till,
      choose(first.id, cai),
      choose(second.id, ben),
      fee(first.id, { id: moved }),
      till.line(first.id, green),
      fee(first.id, { id: wrong }),
      till.command("order.void_line", { orderId: first.id, lineId: wrong, body: { version: 4, reason: "Wrong" } }),
      till.command("order.move_line", { orderId: first.id, lineId: moved, body: { toOrderId: second.id, version: 5 } }),
      fee(second.id, { quantity: 2 }),
      till.sale(shiftId, second.id, 3000),
      fee(none.id),
      till.command("order.void", { orderId: none.id, body: { version: 2, reason: "Wrong" } }),
    );
    const yesterday = { at: "2027-01-14T02:00:00.000Z" };
    await sendAll(till, till.line(first.id, { ...caddieFee }, yesterday));
    const unassigned = await passport("F-4");
    await sendAll(till, fee(unassigned.id));
    // -----
    // A SKU marked again later does not change what an earlier line was sold as.
    // -----
    await acme.manager.call("PATCH", `/golf/skus/${caddieFee.skuId}`, { chargeType: "green" });

    expect((await report(acme)).body).toMatchObject({
      data: {
        caddieFees: [
          { caddieId: ben, number: "1", name: "Ben", total: 2000 },
          { caddieId: cai, number: "2", name: "Cai", total: 1000 },
          { caddieId: null, number: null, name: null, total: 1000 },
        ],
      },
    });
  });
});

describe("the caddie fees of a cancelled round", () => {
  it("leave out a fee sold after the cancel", async () => {
    const acme = await newBusiness(test, "Late", ["pos", "golf"]);
    const caddieFee = await feeSku(acme, "CL", "caddie");
    const { till, passport } = await desk(acme);
    const { id } = await passport("C-1");
    const cancel = till.command("golf.set_round", { orderId: id, body: { state: "cancelled" } });
    await sendAll(till, cancel, till.line(id, caddieFee));
    expect((await report(acme)).body).toMatchObject({ data: { caddieFees: [] } });
  });
});

describe("the sales of a day", { timeout: 30_000 }, () => {
  it("total by the outlet of each line's posting terminal, walk-in orders too", async () => {
    const acme = await newBusiness(test, "Outlets", ["pos", "golf"]);
    const { manager, tenant } = acme;
    const front = await desk(acme);
    const teeHouse = await newTill(test, acme);
    const lounge = await newTill(test, acme);
    const spare = await newTill(test, acme);
    const outlet = async (name: string, ...tills: Till[]) => {
      const id = test.deps.newId<"Command">();
      await make(manager, "/golf/outlets", { id, storeId: tenant.storeId, name });
      for (const till of tills) {
        const path = `/golf/outlets/terminals/${till.terminal.id}`;
        expect(await manager.call("PUT", path, { outletId: id })).toMatchObject({ status: 200 });
      }
      return id;
    };
    const teeHouseId = await outlet("Tee house", teeHouse);
    const loungeId = await outlet("Lounge", lounge, spare);
    const { id } = await front.passport("O-1");
    const walkIn = teeHouse.id();
    await sendAll(front.till, front.till.line(id));
    await sendAll(teeHouse, teeHouse.line(id, { quantity: 2 }), teeHouse.openOrder(walkIn), teeHouse.line(walkIn));
    await sendAll(lounge, lounge.line(id, { quantity: 3 }));
    const yesterday = { at: "2027-01-14T02:00:00.000Z" };
    const earlier = spare.id();
    await sendAll(spare, spare.line(id), spare.openOrder(earlier, yesterday), spare.line(earlier, {}, yesterday));

    expect((await report(acme)).body).toMatchObject({
      data: {
        outletSales: [
          { outletId: loungeId, name: "Lounge", total: 4000 },
          { outletId: teeHouseId, name: "Tee house", total: 3000 },
          { outletId: null, name: null, total: 1000 },
        ],
      },
    });
  });
});

describe("who reads the golf daily report", () => {
  it("is staff with report.view of the store's own tenant, with golf on", async () => {
    const acme = await newBusiness(test, "Mine", ["pos", "golf"]);
    const globex = await newBusiness(test, "Theirs", ["pos", "golf"]);
    const plain = await newBusiness(test, "Plain");
    const { till, passport } = await desk(acme);
    const { id } = await passport("W-1");
    await sendAll(till, till.line(id));

    expect((await report(globex)).body).toMatchObject({
      data: { passports: [], roundsNotEnded: [], caddieFees: [], outletSales: [] },
    });
    expect(await report(globex, DATE, acme.tenant.storeId)).toEqual(NOT_FOUND);
    expect(await report(plain)).toMatchObject({ status: 403, body: { error: { code: "MODULE_OFF" } } });
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'report.view')
      where tenant_id = ${acme.tenant.tenantId}`);
    expect(await report(acme)).toMatchObject({ status: 403, body: { error: { code: "FORBIDDEN" } } });
  });
});
