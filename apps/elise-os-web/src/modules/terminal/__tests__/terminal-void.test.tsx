import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { partPaidShare } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import { actions, cleanup, connection, press, signIn, type } from "./till.ts";

afterEach(cleanup);

// -----
// A paired terminal with Ana signed in and a shift open.
// -----
const atTheTill = async (api: ReturnType<typeof fakeApi> = fakeApi()) => {
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await type("Opening float", "0");
  await press("Open shift");
  await screen.findByRole("button", { name: "New order" });
  return api;
};

const sellTwoBalls = async () => {
  await press("New order");
  await press("Ball 250.50");
  await screen.findByText("Total 250.50");
  await press("Ball 250.50");
  await screen.findByText("Total 501.00");
};

const voidFirstLine = async (reason: string) => {
  fireEvent.click(screen.getAllByRole("button", { name: /^Void \d+ × Ball$/u })[0] ?? document.body);
  await type("Reason", reason);
  await press("Void line");
};

const bodiesOf = (api: ReturnType<typeof fakeApi>, sent: "order.void" | "order.void_line") =>
  api.received.filter((command) => command.type === sent).map((command) => ("body" in command ? command.body : null));

describe("voiding at the register with no connection", () => {
  it("asks for a reason, then leaves the line out of the total at once", async () => {
    const api = await atTheTill();
    connection(api.network, true);
    await sellTwoBalls();

    await voidFirstLine("  ");
    expect(await screen.findByText("Enter a reason")).toBeTruthy();
    expect(screen.getByText("Total 501.00")).toBeTruthy();

    await type(/^Reason/u, "Wrong item");
    await press("Void line");
    expect(await screen.findByText("Total 250.50")).toBeTruthy();
    expect(screen.getAllByText("1 × Ball")).toHaveLength(1);
    expect(actions()[0]).toBe("Void Ball on FD1-00001 · waiting");

    connection(api.network, false);
    await waitFor(() => expect(actions()[0]).toBe("Void Ball on FD1-00001 · sent"));
    expect(bodiesOf(api, "order.void_line")).toEqual([{ version: 3, reason: "Wrong item" }]);
  });

  it("asks for a reason, then removes the order from the open orders", async () => {
    const api = await atTheTill();
    connection(api.network, true);
    await sellTwoBalls();
    await voidFirstLine("Wrong item");
    await screen.findByText("Total 250.50");

    await press("Void order");
    await press("Void order");
    expect(await screen.findByText("Enter a reason")).toBeTruthy();
    await type(/^Reason/u, "Guest left");
    await press("Void order");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.queryByRole("button", { name: /FD1-00001 ·/u })).toBeNull());
    expect(screen.getByText("No order selected.")).toBeTruthy();
    expect(actions()[0]).toBe("Void order FD1-00001 · waiting");

    connection(api.network, false);
    await waitFor(() => expect(actions()[0]).toBe("Void order FD1-00001 · sent"));
    expect(bodiesOf(api, "order.void")).toEqual([{ version: 4, reason: "Guest left" }]);
  });
});

describe("an order with a payment", () => {
  it("offers no void", async () => {
    const api = fakeApi();
    api.data.copy = { ...api.data.copy, openOrders: [partPaidShare()] };
    await atTheTill(api);
    await press("FD2-00004 · 50.00");
    expect(await screen.findByText("Share of Ball")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Void/u })).toBeNull();
  });
});

describe("a refused void", () => {
  it.each([
    ["ORDER_VERSION_STALE", "the order changed on another terminal"],
    ["ORDER_HAS_ALLOCATIONS", "money has been taken for this order"],
    ["ORDER_CLOSED", "the order was already paid or void"],
    ["LINE_VOID", "the line was already void"],
  ])("shows the reason for %s and keeps the line", async (code, words) => {
    const api = await atTheTill();
    connection(api.network, true);
    await sellTwoBalls();
    await voidFirstLine("Wrong item");
    await screen.findByText("Total 250.50");
    api.refusals.set("order.void_line", code);
    connection(api.network, false);

    await waitFor(() => expect(actions()[0]).toBe(`Void Ball on FD1-00001 · refused: ${words}`));
    expect(await screen.findByText("Total 501.00")).toBeTruthy();
  });
});
