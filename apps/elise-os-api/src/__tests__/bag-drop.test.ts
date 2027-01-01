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
let globex: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
  globex = await newBusiness(test, "Globex", ["pos", "golf"]);
});

afterAll(async () => {
  await test.close();
});

type Till = Awaited<ReturnType<typeof newTill>>;

const drop = (till: Till, bagTag: string, clubs = 14, id: string = till.id()) =>
  till.command("golf.drop_bag", { body: { id, bagTag, clubs } });

const bags = async (till: Till) => {
  const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
  return CopyAnswerSchema.parse(answer.body).data.golf?.bags;
};

describe("a bag drop", () => {
  it("is kept with who took it and when, shown to every terminal of the store, and audited", async () => {
    const [caddieHouse, desk] = [await newTill(test, acme), await newTill(test, acme)];
    const command = drop(caddieHouse, " 12 ", 13);
    expect(await caddieHouse.sync(command)).toEqual([sent(command)]);
    expect(await bags(desk)).toEqual([
      expect.objectContaining({ bagTag: "12", clubs: 13, takenBy: expect.any(String), takenAt: expect.any(String) }),
    ]);
    const audited = await test.query(sql`select action, staff_id from audit_log
      where table_name = 'golf_bag_drops' and after->>'bag_tag' = '12'`);
    expect(audited).toMatchObject([{ action: "insert", staff_id: expect.any(String) }]);
  });

  it("refuses a tag another bag or a passport holds, whatever its case", async () => {
    const till = await newTill(test, acme);
    const first = drop(till, "B-7");
    const again = drop(till, "b-7");
    expect(await till.sync(first, again)).toEqual([sent(first), refused(again, "BAG_DROP_TAG_TAKEN")]);

    const playerId = till.id();
    const orderId = till.id();
    const passportNumber = `270115-${till.terminal.code}-001`;
    const body = {
      id: orderId,
      number: `${till.terminal.code}-00001`,
      playerId,
      passportNumber,
      paperSerial: "A-1",
      bagDropId: null,
    };
    const player = till.command("customer.add", { body: { partyId: playerId, name: "Pat" } });
    const open = till.command("golf.open_passport", { body });
    const tagged = till.command("golf.set_bag_tag", { orderId, body: { bagTag: "C-9" } });
    const held = drop(till, "c-9");
    expect(await till.sync(player, open, tagged, held)).toEqual([
      sent(player),
      sent(open),
      sent(tagged),
      refused(held, "BAG_TAG_TAKEN"),
    ]);
  });

  it("stays in its own store and tenant", async () => {
    const till = await newTill(test, acme);
    const command = drop(till, "S-1");
    expect(await till.sync(command)).toEqual([sent(command)]);
    const elsewhere = await newTill(test, acme, await addStore(test, acme.tenant));
    const other = await newTill(test, globex);
    expect(await bags(elsewhere)).toEqual([]);
    expect(await bags(other)).toEqual([]);
    const same = drop(other, "S-1");
    expect(await other.sync(same)).toEqual([sent(same)]);
  });
});
