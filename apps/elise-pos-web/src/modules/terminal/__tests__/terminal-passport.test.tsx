import type { TerminalCopy } from "@repo/contracts";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { choose, chosenIn, cleanup, connection, newPassport, press, signIn, toOrder, type } from "./till.ts";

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
const offline = async (
  golf: boolean,
  caddies: NonNullable<TerminalCopy["golf"]>["caddies"] = [],
  players: readonly { readonly id: string; readonly name: string; readonly number: string | null }[] = [],
) => {
  const api = fakeApi();
  const members = players.flatMap(({ id, number }) => (number === null ? [] : [{ partyId: id, number }]));
  const part = {
    passports: [],
    caddies,
    members,
    bags: [],
    closedOrders: [],
    lostKeySkuId: null,
    feeSkuIds: [],
    feeSkus: [],
  };
  const customers = players.map(({ id, name }) => ({ id, name, kind: "person" as const, customerGroupId: null }));
  if (golf) api.data.copy = { ...api.data.copy, golf: part, customers: [...api.data.copy.customers, ...customers] };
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
  (await screen.findByText(orderNumber, { selector: "dd" })).closest("section")?.textContent;

const playersListed = () => [...screen.getByRole("list", { name: "Players" }).children].map((item) => item.textContent);

describe("opening a passport at the register", () => {
  it("adds the player, numbers each passport of the day and refuses a serial in use, offline", async () => {
    const api = await offline(true);
    await newPassport();
    await addPlayer("Pat Cruz");
    await type("Paper serial", " A-0001 ");
    await press("18 holes");
    await type("Cart number", "7");
    await type("Tee time", "06:30");
    await press("No bag");
    await press("Open passport");
    expect(await passportShown("FD1-00001")).toContain("Passport270115-FD1-001Paper serialA-0001");
    await toOrder();
    expect((await screen.findByRole("heading", { name: "Order FD1-00001" })).closest("aside")?.textContent).toContain(
      "Checked in\nPassport 270115-FD1-001 · Paper serial A-0001",
    );
    await press("Front desk");
    const find = "Find passport by tag, number, serial or player";
    await type(find, "pat");
    expect(screen.getByRole("button", { name: /270115-FD1-001/u })).toBeDefined();
    await type(find, "nobody");
    expect(screen.queryByRole("button", { name: /270115-FD1-001/u })).toBeNull();
    await type(find, "a-0001");
    expect(screen.getByRole("button", { name: /270115-FD1-001/u })).toBeDefined();
    await type(find, "");

    await press("New passport");
    await addPlayer("Sam Reyes");
    await type("Paper serial", "a-0001");
    await press("No bag");
    await press("Open passport");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Passport 270115-FD1-001 already has this paper serial",
    );
    await type("Paper serial", "A-0002");
    await press("No bag");
    await press("Open passport");
    expect(await passportShown("FD1-00002")).toContain("Passport270115-FD1-002");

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
    fireEvent.click(await screen.findByRole("combobox", { name: "Caddie" }));
    const offered = await screen.findAllByRole("option");
    expect(offered.map((option) => option.textContent)).toEqual(["Not set", "12 · Cai Santos", "14 · Lee Tan"]);
    fireEvent.keyDown(offered[0] ?? document.body, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    await choose("Caddie", "12 · Cai Santos");
    await press("No bag");
    await press("Open passport");
    expect(await passportShown("FD1-00001")).toContain("Passport270115-FD1-001");
    await waitFor(() => expect(chosenIn("Caddie")).toBe("12 · Cai Santos"));

    await choose("Caddie", "14 · Lee Tan");
    await waitFor(() => expect(chosenIn("Caddie")).toBe("14 · Lee Tan"));

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("golf.set_caddie"));
    const sent = api.received.filter((command) => command.type.startsWith("golf."));
    expect(sent).toMatchObject([{ body: { caddieId: CADDIE_A } }, { body: { caddieId: CADDIE_B } }]);
    await waitFor(() => expect(chosenIn("Caddie")).toBe("14 · Lee Tan"));
  });

  it("finds a player by member number and tells two of one name apart, offline", async () => {
    const first = "01900000-0000-7000-8000-0000000000d1";
    const second = "01900000-0000-7000-8000-0000000000d2";
    const api = await offline(
      true,
      [],
      [
        { id: first, name: "Juan Cruz", number: "M-10" },
        { id: second, name: "Juan Cruz", number: "M-1" },
      ],
    );
    await newPassport();
    await type("Find player", "juan");
    expect(playersListed()).toEqual(["Juan Cruz M-10", "Juan Cruz M-1"]);
    await type("Find player", "m-1");
    expect(playersListed()).toEqual(["Juan Cruz M-1", "Juan Cruz M-10"]);
    await type("Find player", "m-99");
    expect(playersListed()).toEqual([]);
    expect(screen.getByText("No player matches “m-99”.")).toBeDefined();
    expect(screen.getByRole("button", { name: "New customer" })).toBeDefined();

    await type("Find player", "M-10");
    await press("Juan Cruz M-10");
    expect(screen.getByRole("button", { name: "Change player" }).parentElement?.textContent).toContain(
      "Juan Cruz M-10",
    );
    await type("Paper serial", "A-0001");
    await press("No bag");
    await press("Open passport");
    expect(await passportShown("FD1-00001")).toContain("270115-FD1-001");
    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("golf.open_passport"));
    const [opened] = api.received.filter((command) => command.type === "golf.open_passport");
    expect(opened?.body).toMatchObject({ playerId: first });
  });

  it("is not offered while the golf module is off", async () => {
    await offline(false);
    expect(screen.queryByRole("button", { name: "Front desk" })).toBeNull();
    expect(screen.queryByRole("button", { name: "New passport" })).toBeNull();
  });
});
