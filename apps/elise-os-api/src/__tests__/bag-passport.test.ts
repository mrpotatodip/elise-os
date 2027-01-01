import { TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { addStore, send } from "./terminal-harness.ts";

const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
});

afterAll(async () => {
  await test.close();
});

const desk = async () => {
  const till = await newTill(test, acme);
  const playerId = till.id();
  const added = till.command("customer.add", { body: { partyId: playerId, name: "Pat" } });
  expect(await till.sync(added)).toEqual([sent(added)]);
  let count = 0;
  const passport = (bag: { bagDropId?: string | null }) => {
    count += 1;
    const padded = String(count).padStart(3, "0");
    const body = {
      id: till.id(),
      number: `${till.terminal.code}-00${padded}`,
      playerId,
      passportNumber: `270115-${till.terminal.code}-${padded}`,
      paperSerial: `${till.terminal.code}-${padded}`,
      ...bag,
    };
    return { body, command: till.command("golf.open_passport", { body }) };
  };
  const drop = async (bagTag: string) => {
    const id = till.id();
    const command = till.command("golf.drop_bag", { body: { id, bagTag, clubs: 14 } });
    expect(await till.sync(command)).toEqual([sent(command)]);
    return id;
  };
  const copy = async () => {
    const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    return CopyAnswerSchema.parse(answer.body).data;
  };
  return { till, passport, drop, copy };
};

describe("a passport opened from a bag drop", () => {
  it("takes the bag's tag, and no other passport takes the bag", async () => {
    const { till, passport, drop, copy } = await desk();
    const bagDropId = await drop("31");
    const first = passport({ bagDropId });
    const second = passport({ bagDropId });
    expect(await till.sync(first.command, second.command)).toEqual([
      sent(first.command),
      refused(second.command, "BAG_DROP_TAKEN"),
    ]);
    const seen = await copy();
    expect(seen.golf?.bags).toEqual([expect.objectContaining({ id: bagDropId, passportOrderId: first.body.id })]);
    expect(seen.openOrders).toEqual([expect.objectContaining({ id: first.body.id, externalId: "31" })]);
  });

  it("needs a bag or no bag said, and a bag of its own store", async () => {
    const { till, passport } = await desk();
    const theirs = till.id();
    const annex = await addStore(test, acme.tenant);
    await test.query(sql`insert into golf_bag_drops (tenant_id, id, store_id, bag_tag, clubs, taken_by, taken_at)
      values (${acme.tenant.tenantId}, ${theirs}, ${annex}, '41', 14, ${acme.cashier}, now())`);
    const silent = passport({});
    const foreign = passport({ bagDropId: theirs });
    const without = passport({ bagDropId: null });
    expect(await till.sync(silent.command, foreign.command, without.command)).toEqual([
      refused(silent.command, "BAG_REQUIRED"),
      refused(foreign.command, "NOT_FOUND"),
      sent(without.command),
    ]);
  });
});
