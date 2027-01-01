import type { ModuleName } from "@repo/db";
import { OrderSchema, SyncAnswerSchema, TenderTypeSchema } from "@repo/contracts";
import { expect } from "vitest";
import { z } from "zod";

import { NOW, type TestApp } from "./harness.ts";
import {
  addStaff,
  deviceHeaders,
  pair,
  send,
  sessionAt,
  signedIn,
  type Manager,
  type Tenant,
  type Terminal,
} from "./terminal-harness.ts";

type Body = NonNullable<Parameters<typeof send>[3]>;

const CreatedSchema = z.object({ data: z.object({ id: z.uuid() }) });
const OrderAnswerSchema = z.object({ data: OrderSchema });
const ResultsSchema = z.object({ data: SyncAnswerSchema });
const ListsSchema = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });
const TendersSchema = z.object({ data: z.array(TenderTypeSchema) });

export const AT = new Date(NOW).toISOString();

// -----
// The cash tender every new tenant with the POS starts with.
// -----
export const seededCash = async (manager: Manager) => {
  const tenders = TendersSchema.parse((await manager.call("GET", "/pos/tender-types")).body).data;
  return z.uuid().parse(tenders.find((tender) => tender.key === "cash")?.id);
};

export const make = async (manager: Manager, path: string, body: Body) => {
  const answer = await manager.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return CreatedSchema.parse(answer.body).data.id;
};

// -----
// A tenant with one SKU priced 1000, a cash tender and a cashier.
// -----
export const newBusiness = async (test: TestApp, name: string, modules?: ModuleName[]) => {
  const email = `${name.toLowerCase()}@example.com`;
  const tenant: Tenant = await test.addTenant(name, email, modules);
  const manager = await signedIn(test, tenant, email);
  const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
  const categoryId = await make(manager, "/pos/categories", { name: "Goods" });
  const taxClassId = await make(manager, "/pos/tax-classes", { key: "vat", name: "VAT" });
  const productId = await make(manager, "/pos/products", { categoryId, name: "Ball" });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code: "BALL", taxClassId });
  const lists = ListsSchema.parse((await manager.call("GET", "/pos/price-lists")).body).data;
  const listId = z.uuid().parse(lists.find((list) => list.standard)?.id);
  const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, {
    skuId,
    price: 1000,
    effectiveFrom: "2026-01-01",
  });
  const cash = await seededCash(manager);
  return { tenant, manager, cashier, skuId, taxClassId, listId, priceRowId, cash };
};

export type Business = Awaited<ReturnType<typeof newBusiness>>;

let tills = 0;

// -----
// A paired terminal of the business's first store. `command` builds a queued
// command signed by the cashier; `sync` sends a batch with the device
// credential only, as the terminal does.
// -----
export const newTill = async (test: TestApp, business: Business, storeId: string = business.tenant.storeId) => {
  tills += 1;
  const code = `S${tills}`;
  const terminal: Terminal = await pair(test, business.manager, storeId, code);
  const headers = deviceHeaders(terminal);
  const id = () => test.deps.newId<"Command">();
  const command = (type: string, fields: Body = {}, over: Body = {}) => ({
    commandId: id(),
    staffId: business.cashier,
    at: AT,
    type,
    ...fields,
    ...over,
  });
  const post = (commands: Body[]) => send(test, "POST", "/terminal/sync", { commands }, headers);
  const sync = async (...commands: Body[]) => {
    const answer = await post(commands);
    expect(answer).toMatchObject({ status: 200 });
    return ResultsSchema.parse(answer.body).data;
  };
  let orders = 0;
  const openOrder = (orderId: string, over: Body = {}, body: Body = {}) => {
    orders += 1;
    const number = `${code}-${String(orders).padStart(5, "0")}`;
    return command("order.open", { body: { id: orderId, number, ...body } }, over);
  };
  const line = (orderId: string, over: Body = {}, envelope: Body = {}) =>
    command(
      "order.add_line",
      {
        orderId,
        body: {
          id: id(),
          skuId: business.skuId,
          quantity: 1,
          priceDataVersion: 1_000_000,
          standardPrice: 1000,
          unitPrice: 1000,
          priceRowId: business.priceRowId,
          modifiers: [],
          ...over,
        },
      },
      envelope,
    );
  const openShift = (shiftId: string, over: Body = {}) =>
    command("shift.open", { body: { id: shiftId, openingFloat: 0 } }, over);
  const sale = (shiftId: string, orderId: string, amount: number, over: Body = {}, envelope: Body = {}) =>
    command(
      "payment.record",
      {
        shiftId,
        body: {
          id: id(),
          kind: "sale",
          tenderTypeId: business.cash,
          amount,
          allocations: [{ orderId, kind: "charge", amount, version: 1 }],
          ...over,
        },
      },
      envelope,
    );
  const signedInHeaders = async () => deviceHeaders(terminal, await sessionAt(test, terminal, business.cashier));
  const read = async (orderId: string) => {
    const answer = await send(test, "GET", `/terminal/orders/${orderId}`, undefined, await signedInHeaders());
    return OrderAnswerSchema.parse(answer.body).data;
  };
  return { terminal, headers, signedInHeaders, id, command, post, sync, openOrder, line, openShift, sale, read };
};

export const sent = (command: { commandId: string }, flags: string[] = []) => ({
  commandId: command.commandId,
  outcome: "sent",
  code: null,
  flags,
});

export const refused = (command: { commandId: string }, code: string) => ({
  commandId: command.commandId,
  outcome: "refused",
  code,
  flags: [],
});
