import type { TenderType } from "@repo/contracts";
import { render, screen } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, press, signIn, type } from "./till.ts";

const GCASH: TenderType = {
  id: "01900000-0000-7000-8000-0000000000e9",
  key: "gcash",
  name: "GCash",
  kind: "e_wallet",
  opensDrawer: false,
  needsReference: true,
  givesChange: false,
  takesTips: true,
};

afterEach(cleanup);

// -----
// A ball on an order, with the network off and GCash beside cash.
// -----
const ball = async () => {
  const api = fakeApi();
  api.data.copy = { ...api.data.copy, tenderTypes: [...api.data.copy.tenderTypes, GCASH] };
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  connection(api.network, true);
  await type("Opening float", "0");
  await press("Open shift");
  await press("New order");
  await press(/^Ball /u);
  await screen.findByText("Total 250.50");
  return api;
};

const record = () => screen.getByRole<HTMLButtonElement>("button", { name: "Record payment" });

describe("paying by a tender other than cash", () => {
  it("takes the amount due offline, and only with its reference number", async () => {
    const api = await ball();
    await press("Pay");
    await press("GCash");
    expect(screen.queryByLabelText("Cash received")).toBeNull();
    expect(screen.queryByRole("group", { name: "Keypad" })).toBeNull();
    expect(record().disabled).toBe(true);
    await type("Reference number", " 99812 ");
    await press("Record payment");
    await screen.findByText("Order FD1-00001 is paid.");
    expect(screen.queryByText(/^Change/u)).toBeNull();

    connection(api.network, false);
    await screen.findByText("Synced");
    const [payment] = api.received.filter((command) => command.type === "payment.record");
    expect(payment?.body).toMatchObject({ tenderTypeId: GCASH.id, amount: 25050, reference: "99812" });
    expect(payment?.body).not.toHaveProperty("tendered");
  });

  it("starts on cash", async () => {
    await ball();
    await press("Pay");
    expect(screen.getByRole("button", { name: "Cash" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByLabelText("Cash received")).toBeTruthy();
  });
});
