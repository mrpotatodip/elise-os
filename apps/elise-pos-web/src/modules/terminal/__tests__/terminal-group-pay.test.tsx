import { render, screen, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, press, signIn, type } from "./till.ts";

afterEach(cleanup);

// -----
// Two orders with a ball on each, with the network off.
// -----
const twoBalls = async () => {
  const api = fakeApi();
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  connection(api.network, true);
  await type("Opening float", "0");
  await press("Open shift");
  for (const number of ["FD1-00001", "FD1-00002"]) {
    await press("New order");
    await screen.findByRole("heading", { name: `Order ${number}` });
    await press(/^Ball /u);
    await screen.findByText("Total 250.50");
  }
  return api;
};

const addTheOther = async () => {
  await press("Add orders");
  const dialog = await screen.findByRole("dialog", { name: "Pay several orders" });
  await press(/FD1-00001/u);
  expect(within(dialog).getByText("2 orders")).toBeTruthy();
  expect(within(dialog).getByText("501.00")).toBeTruthy();
  await press("Done");
};

describe("paying several orders with one payment", () => {
  it("takes one payment offline, allocated to each order", async () => {
    const api = await twoBalls();
    await addTheOther();
    await screen.findByText("Total 501.00");
    await type("Cash received", "600");
    await press("Pay");
    await screen.findByText("Orders FD1-00002, FD1-00001 are paid.");
    expect(screen.queryByRole("button", { name: /FD1-0000/u })).toBeNull();

    connection(api.network, false);
    await screen.findByText("Synced");
    const payments = api.received.filter((command) => command.type === "payment.record");
    expect(payments).toHaveLength(1);
    expect(payments[0]?.body).toMatchObject({
      amount: 50100,
      tendered: 60000,
      allocations: [{ amount: 25050 }, { amount: 25050 }],
    });
  });

  it("pays only the open order once the other is taken back out", async () => {
    await twoBalls();
    await addTheOther();
    await press("2 orders");
    await press(/FD1-00001/u);
    await press("Done");
    await screen.findByText("Total 250.50");
    expect(screen.getByRole("button", { name: "Add orders" })).toBeTruthy();
  });
});
