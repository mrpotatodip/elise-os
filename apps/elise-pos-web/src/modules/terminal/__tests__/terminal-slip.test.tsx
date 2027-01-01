import { render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, newPassport, press, signIn, toOrder, type } from "./till.ts";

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

const panel = () => screen.getByRole("heading", { name: "Order FD1-00001" }).closest("aside")?.textContent;

describe("an order slip number at the register", () => {
  it("is typed while adding to a passport, shown on the line and sent as its note", async () => {
    const api = fakeApi();
    const golf = {
      passports: [],
      closedOrders: [],
      caddies: [],
      members: [],
      bags: [],
      lostKeySkuId: null,
      feeSkuIds: [],
      feeSkus: [],
    };
    api.data.copy = { ...api.data.copy, golf };
    render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
    await type("Pairing code", PAIRING_CODE);
    await press("Pair");
    await signIn();
    await screen.findByRole("button", { name: "Open shift" });
    connection(api.network, true);
    await type("Opening float", "0");
    await press("Open shift");
    await newPassport();
    await press("New customer");
    await type("Customer name", "Pat Cruz");
    await press("Add customer");
    await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
    await type("Paper serial", "A-0001");
    await press("No bag");
    await press("Open passport");
    await toOrder();

    await type("Slip number", " 1042 ");
    await press(/^Ball /u);
    await waitFor(() => expect(panel()).toContain("Slip 1042"));
    expect(screen.getByLabelText<HTMLInputElement>("Slip number").value).toBe("");

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("order.add_line"));
    const [added] = api.received.filter((command) => command.type === "order.add_line");
    expect(added?.body).toMatchObject({ note: "1042" });
  });

  it("is not asked for on an order that is not a passport", async () => {
    const api = fakeApi();
    render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
    await type("Pairing code", PAIRING_CODE);
    await press("Pair");
    await signIn();
    await type("Opening float", "0");
    await press("Open shift");
    await press("New order");
    await screen.findByLabelText("Search items");
    expect(screen.queryByLabelText("Slip number")).toBeNull();
  });
});
