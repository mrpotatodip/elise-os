import { CaddieListSchema, CaddieSchema, PassportSchema, TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { NOT_FOUND, send } from "./terminal-harness.ts";

const CaddieAnswerSchema = z.object({ data: CaddieSchema });
const ListAnswerSchema = z.object({ data: CaddieListSchema });
const PassportAnswerSchema = z.object({ data: PassportSchema });
const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

let test: TestApp;
let acme: Business;
let globex: Business;
let plain: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
  globex = await newBusiness(test, "Globex", ["pos", "golf"]);
  plain = await newBusiness(test, "Plain");
});

afterAll(async () => {
  await test.close();
});

let numbers = 0;

const addCaddie = async (business: Business, name: string) => {
  numbers += 1;
  const answer = await business.manager.call("POST", "/golf/caddies", { name, number: `C${numbers}` });
  expect(answer).toMatchObject({ status: 201 });
  return CaddieAnswerSchema.parse(answer.body).data;
};

const end = (business: Business, caddieId: string) =>
  business.manager.call("PATCH", `/golf/caddies/${caddieId}`, { status: "ended" });

// -----
// A till of the business with a player, and passports opened for them.
// -----
const desk = async (business: Business) => {
  const till = await newTill(test, business);
  const playerId = till.id();
  const added = till.command("customer.add", { body: { partyId: playerId, name: "Pat Player" } });
  expect(await till.sync(added)).toEqual([sent(added)]);
  let count = 0;
  const passport = (caddieId: string | null = null) => {
    count += 1;
    const tail = String(count).padStart(3, "0");
    return {
      id: till.id(),
      number: `${till.terminal.code}-00${tail}`,
      playerId,
      passportNumber: `270115-${till.terminal.code}-${tail}`,
      paperSerial: `${till.terminal.code}-${tail}`,
      caddieId,
      bagDropId: null,
    };
  };
  const open = (body: ReturnType<typeof passport>) => till.command("golf.open_passport", { body });
  const choose = (orderId: string, caddieId: string) =>
    till.command("golf.set_caddie", { orderId, body: { caddieId } });
  const signedInCall = async (method: string, path: string, body?: Record<string, z.core.util.JSONType>) =>
    send(test, method, `/terminal${path}`, body, await till.signedInHeaders());
  const caddieOf = async (orderId: string) => {
    const answer = await signedInCall("GET", `/golf/passports/${orderId}`);
    return PassportAnswerSchema.parse(answer.body).data.round.caddieId;
  };
  const copy = async () =>
    CopyAnswerSchema.parse((await send(test, "GET", "/terminal/copy", undefined, till.headers)).body).data;
  return { till, passport, open, choose, signedInCall, caddieOf, copy };
};

describe("the caddie list", () => {
  it("adds, changes and ends a caddie, each in the audit log", async () => {
    const caddie = await addCaddie(acme, "Cai Santos");
    expect(caddie).toMatchObject({ name: "Cai Santos", status: "active" });
    const changed = await acme.manager.call("PATCH", `/golf/caddies/${caddie.id}`, {
      name: "Cai D. Santos",
      number: "A-7",
    });
    expect(changed).toMatchObject({ status: 200, body: { data: { name: "Cai D. Santos", number: "A-7" } } });
    expect(await end(acme, caddie.id)).toMatchObject({ status: 200, body: { data: { status: "ended" } } });
    const list = ListAnswerSchema.parse((await acme.manager.call("GET", "/golf/caddies")).body).data;
    expect(list).toContainEqual({ id: caddie.id, name: "Cai D. Santos", number: "A-7", status: "ended" });
    const audited = await test.query(sql`
      select action, staff_id from audit_log
      where table_name = 'golf_caddies' and after->>'party_id' = ${caddie.id} order by id`);
    const by = { staff_id: acme.tenant.managerId };
    expect(audited).toEqual([
      { action: "insert", ...by },
      { action: "update", ...by },
      { action: "update", ...by },
    ]);
  });

  it("refuses a number another caddie has", async () => {
    const first = await addCaddie(acme, "Dee");
    expect(await acme.manager.call("POST", "/golf/caddies", { name: "Eli", number: first.number })).toMatchObject({
      status: 409,
      body: { error: { code: "CADDIE_NUMBER_TAKEN" } },
    });
  });

  it("needs the golf permission to change the list", async () => {
    const caddie = await addCaddie(acme, "Fay");
    const other = await newBusiness(test, "Initech", ["pos", "golf"]);
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'caddie.manage')
      where tenant_id = ${other.tenant.tenantId}`);
    const refusal = { status: 403, body: { error: { code: "FORBIDDEN" } } };
    expect(await other.manager.call("POST", "/golf/caddies", { name: "Gus", number: "G1" })).toMatchObject(refusal);
    expect(await other.manager.call("PATCH", `/golf/caddies/${caddie.id}`, { status: "ended" })).toMatchObject(refusal);
  });

  it("is another tenant's own", async () => {
    const caddie = await addCaddie(acme, "Hal");
    expect(await end(globex, caddie.id)).toEqual(NOT_FOUND);
    const list = ListAnswerSchema.parse((await globex.manager.call("GET", "/golf/caddies")).body).data;
    expect(list.map((each) => each.id)).not.toContain(caddie.id);
  });

  it("is refused while the golf module is off", async () => {
    const off = { status: 403, body: { error: { code: "MODULE_OFF" } } };
    expect(await plain.manager.call("GET", "/golf/caddies")).toMatchObject(off);
    expect(await plain.manager.call("POST", "/golf/caddies", { name: "Ida", number: "I1" })).toMatchObject(off);
  });

  it("is in the terminal copy", async () => {
    const { copy } = await desk(acme);
    const caddie = await addCaddie(acme, "Jo");
    expect((await copy()).golf?.caddies).toContainEqual(caddie);
  });
});

describe("a caddie on a round", () => {
  it("is chosen when the passport opens, and changed later, offline", async () => {
    const [first, second] = [await addCaddie(acme, "Kim"), await addCaddie(acme, "Lee")];
    const { till, passport, open, choose, caddieOf } = await desk(acme);
    const body = passport(first.id);
    const opened = open(body);
    expect(await till.sync(opened)).toEqual([sent(opened)]);
    expect(await caddieOf(body.id)).toBe(first.id);
    const changed = choose(body.id, second.id);
    expect(await till.sync(changed)).toEqual([sent(changed)]);
    expect(await till.sync(changed)).toEqual([sent(changed)]);
    expect(await caddieOf(body.id)).toBe(second.id);
  });

  it("is chosen online too", async () => {
    const caddie = await addCaddie(acme, "Mo");
    const { passport, signedInCall } = await desk(acme);
    const body = passport();
    expect(await signedInCall("POST", "/golf/passports", body)).toMatchObject({
      status: 201,
      body: { data: { round: { caddieId: null } } },
    });
    const path = `/golf/passports/${body.id}/caddie`;
    expect(await signedInCall("PUT", path, { caddieId: caddie.id })).toMatchObject({
      status: 200,
      body: { data: { round: { caddieId: caddie.id } } },
    });
  });

  it("must be active", async () => {
    const caddie = await addCaddie(acme, "Nat");
    await end(acme, caddie.id);
    const { till, passport, open, choose, signedInCall, caddieOf } = await desk(acme);
    const inactive = { status: 409, body: { error: { code: "CADDIE_NOT_ACTIVE" } } };
    expect(await signedInCall("POST", "/golf/passports", passport(caddie.id))).toMatchObject(inactive);
    const body = passport();
    await till.sync(open(body));
    const path = `/golf/passports/${body.id}/caddie`;
    expect(await signedInCall("PUT", path, { caddieId: caddie.id })).toMatchObject(inactive);
    const chosen = choose(body.id, caddie.id);
    expect(await till.sync(chosen)).toEqual([refused(chosen, "CADDIE_NOT_ACTIVE")]);
    expect(await caddieOf(body.id)).toBeNull();
  });

  // -----
  // Lines queued after the passport must not be lost with it.
  // -----
  it("who was ended while the till was offline is left off the passport, which still opens", async () => {
    const caddie = await addCaddie(acme, "Oz");
    await end(acme, caddie.id);
    const { till, passport, open, caddieOf } = await desk(acme);
    const body = passport(caddie.id);
    const opened = open(body);
    expect(await till.sync(opened)).toEqual([sent(opened, ["CADDIE_NOT_ACTIVE"])]);
    expect(await caddieOf(body.id)).toBeNull();
  });

  it("cannot be changed once the round has ended", async () => {
    const caddie = await addCaddie(acme, "Pia");
    const { till, passport, open, choose } = await desk(acme);
    const body = passport();
    await till.sync(open(body));
    await test.query(sql`update golf_rounds set state = 'cancelled' where order_id = ${body.id}`);
    const chosen = choose(body.id, caddie.id);
    expect(await till.sync(chosen)).toEqual([refused(chosen, "ROUND_ENDED")]);
  });

  it("is never another tenant's", async () => {
    const caddie = await addCaddie(acme, "Quin");
    const ours = await desk(acme);
    const theirs = await desk(globex);
    expect(await theirs.signedInCall("POST", "/golf/passports", theirs.passport(caddie.id))).toEqual(NOT_FOUND);
    const body = ours.passport();
    await ours.till.sync(ours.open(body));
    const path = `/golf/passports/${body.id}/caddie`;
    const own = await addCaddie(globex, "Rae");
    expect(await theirs.signedInCall("PUT", path, { caddieId: own.id })).toEqual(NOT_FOUND);
    expect(await ours.signedInCall("PUT", path, { caddieId: own.id })).toEqual(NOT_FOUND);
  });
});
