import type { TerminalCopy } from "@repo/contracts";
import { render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, newPassport, press, signIn, toOrder, type } from "./till.ts";

const CADDIE_A = "01900000-0000-7000-8000-0000000000c1";
const CADDIE_B = "01900000-0000-7000-8000-0000000000c2";
const CADDIE_C = "01900000-0000-7000-8000-0000000000c3";

// -----
// 10:00 at the store on 15 January 2027.
// -----
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-15T02:00:00Z"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// -----
// Paired, signed in, with a shift open and then the network off.
// -----
const offline = async (golf: boolean, caddies: NonNullable<TerminalCopy["golf"]>["caddies"] = []) => {
  const api = fakeApi();
  const part = { passports: [], caddies, closedOrders: [], lostKeySkuId: null, feeSkuIds: [] };
  if (golf) api.data.copy = { ...api.data.copy, golf: part };
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  connection(api.network, true);
  await type("Opening float", "0");
  await press("Open shift");
  await screen.findByRole("button", { name: "New order" });
  return api;
};

const addPlayer = async (name: string) => {
  await press("New customer");
  await type("Customer name", name);
  await press("Add customer");
  await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
};

const passportShown = async (orderNumber: string) =>
  (await screen.findByText(new RegExp(`Paper serial .* · Order ${orderNumber}$`, "u"))).closest("section")?.textContent;

describe("opening a passport at the register", () => {
  it("adds the player, numbers each passport of the day and refuses a serial in use, offline", async () => {
    const api = await offline(true);
    await newPassport();
    await addPlayer("Pat Cruz");
    await type("Paper serial", " A-0001 ");
    await press("18 holes");
    await type("Cart number", "7");
    await type("Tee time", "06:30");
    await press("Open passport");
    expect(await passportShown("FD1-00001")).toContain("Passport 270115-FD1-001 · Paper serial A-0001");
    await toOrder();
    expect((await screen.findByRole("heading", { name: "Order FD1-00001" })).closest("aside")?.textContent).toContain(
      "Checked in\nPassport 270115-FD1-001 · Paper serial A-0001",
    );
    await press("Front desk");
    await type("Find passport", "pat");
    expect(screen.getByRole("button", { name: /270115-FD1-001/u })).toBeDefined();
    await type("Find passport", "nobody");
    expect(screen.queryByRole("button", { name: /270115-FD1-001/u })).toBeNull();
    await type("Find passport", "");

    await press("New passport");
    await addPlayer("Sam Reyes");
    await type("Paper serial", "a-0001");
    await press("Open passport");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Passport 270115-FD1-001 already has this paper serial",
    );
    await type("Paper serial", "A-0002");
    await press("Open passport");
    expect(await passportShown("FD1-00002")).toContain("Passport 270115-FD1-002");

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("golf.open_passport"));
    const [first] = api.received.filter((command) => command.type === "golf.open_passport");
    expect(first?.body).toMatchObject({ paperSerial: "A-0001", holes: 18, cartNumber: "7", teeTime: 390 });
    await waitFor(async () => expect(await passportShown("FD1-00002")).toContain("270115-FD1-002"));
  });

  it("chooses an active caddie when opening and changes them later, offline", async () => {
    const api = await offline(true, [
      { id: CADDIE_A, name: "Cai Santos", number: "12", status: "active" },
      { id: CADDIE_B, name: "Lee Tan", number: "14", status: "active" },
      { id: CADDIE_C, name: "Old Hand", number: "3", status: "ended" },
    ]);
    await newPassport();
    await addPlayer("Pat Cruz");
    await type("Paper serial", "A-0001");
    const offered = [...(await screen.findByLabelText("Caddie")).querySelectorAll("option")];
    expect(offered.map((option) => option.textContent)).toEqual(["Not set", "12 · Cai Santos", "14 · Lee Tan"]);
    await type("Caddie", CADDIE_A);
    await press("Open passport");
    expect(await passportShown("FD1-00001")).toContain("Passport 270115-FD1-001");
    await waitFor(() => expect(screen.getByDisplayValue("12 · Cai Santos")).toBeDefined());

    await type("Caddie", CADDIE_B);
    await waitFor(() => expect(screen.getByDisplayValue("14 · Lee Tan")).toBeDefined());

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("golf.set_caddie"));
    const sent = api.received.filter((command) => command.type.startsWith("golf."));
    expect(sent).toMatchObject([{ body: { caddieId: CADDIE_A } }, { body: { caddieId: CADDIE_B } }]);
    await waitFor(() => expect(screen.getByDisplayValue("14 · Lee Tan")).toBeDefined());
  });

  it("is not offered while the golf module is off", async () => {
    await offline(false);
    expect(screen.queryByRole("button", { name: "Front desk" })).toBeNull();
    expect(screen.queryByRole("button", { name: "New passport" })).toBeNull();
  });
});
