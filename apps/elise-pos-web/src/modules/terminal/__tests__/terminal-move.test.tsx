import { render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { partPaidShare } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import { actions, cleanup, connection, press, signIn, type } from "./till.ts";

afterEach(cleanup);

// -----
// A paired terminal with Ana signed in, before a shift is open.
// -----
const atTheTill = async (api: ReturnType<typeof fakeApi>) => {
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
};

// -----
// An empty first order, then a second with two balls, with the network off.
// -----
const twoOrders = async () => {
  const api = fakeApi();
  await atTheTill(api);
  connection(api.network, true);
  await type("Opening float", "0");
  await press("Open shift");
  await press("New order");
  await screen.findByRole("heading", { name: "Order FD1-00001" });
  await press("New order");
  await screen.findByRole("heading", { name: "Order FD1-00002" });
  await press(/^Ball /u);
  await screen.findByText("Total 250.50");
  await press(/^Ball /u);
  await screen.findByText("Total 501.00");
  return api;
};

const moveRow = async () => {
  await press("Split or move");
  await screen.findByRole("dialog", { name: "Split or move" });
  await press(/^2 × Ball/u);
};

const sent = async (api: ReturnType<typeof fakeApi>) => {
  connection(api.network, false);
  await screen.findByText("Synced");
  return api.received.filter((each) => each.type === "order.split_line" || each.type === "order.move_line");
};

const card = (number: string) =>
  within(screen.getByRole("region", { name: "Orders" })).getByRole("button", { name: new RegExp(number, "u") });

describe("splitting and moving lines at the till", () => {
  it("moves some units of a row to another order, offline", async () => {
    const api = await twoOrders();
    await moveRow();
    await press("1");
    await press(/^Move to FD1-00001/u);
    await screen.findByText("Total 250.50");
    expect(card("FD1-00001").getAttribute("aria-label")).toBe("FD1-00001 · 250.50");

    const commands = await sent(api);
    expect(commands.map((command) => command.type)).toEqual(["order.move_line"]);
  });

  it("moves a share by amount, and the shares sum to the line", async () => {
    const api = await twoOrders();
    await moveRow();
    await type(/^Or a share/u, "100.50");
    await press(/^Move to FD1-00001/u);
    await screen.findByText("Total 400.50");
    expect(card("FD1-00001").getAttribute("aria-label")).toBe("FD1-00001 · 100.50");

    const commands = await sent(api);
    expect(commands.map((command) => command.type)).toEqual(["order.split_line", "order.move_line"]);
  });

  it("refuses a share that is not less than the line", async () => {
    await twoOrders();
    await moveRow();
    await type(/^Or a share/u, "250.50");
    expect(await screen.findByText("Enter less than 250.50")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /^Move to/u }).disabled).toBe(true);
  });

  it("shows why a move was refused in the actions list", async () => {
    const api = await twoOrders();
    await moveRow();
    await press("1");
    await press(/^Move to FD1-00001/u);
    await screen.findByText("Total 250.50");
    api.refusals.set("order.move_line", "ORDER_CLOSED");
    connection(api.network, false);

    await waitFor(() =>
      expect(actions()[0]).toBe("Move Ball from FD1-00002 to FD1-00001 · refused: the order was already paid or void"),
    );
    expect(await screen.findByText("Total 501.00")).toBeTruthy();
  });

  it("offers neither on an order with a payment", async () => {
    const api = fakeApi();
    api.data.copy = { ...api.data.copy, openOrders: [partPaidShare()] };
    await atTheTill(api);
    await type("Opening float", "0");
    await press("Open shift");
    await press("FD2-00004 · 50.00");
    await screen.findByText("Paid 100.00, due 50.00");

    expect(screen.queryByRole("button", { name: "Split or move" })).toBeNull();
  });
});
