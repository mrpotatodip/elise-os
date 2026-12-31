import { render, screen } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, openOrderFor, press, signIn, type } from "./till.ts";

afterEach(cleanup);

// -----
// Paired, signed in, with a shift open and then the network off.
// -----
const offline = async () => {
  const api = fakeApi();
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  connection(api.network, true);
  await type("Opening float", "0");
  await press("Open shift");
  await screen.findByRole("button", { name: "New order" });
};

const listed = () => screen.queryAllByRole("button", { name: /^FD1-\d+ ·/u }).map((button) => button.textContent);

describe("an order's external ID at the register", () => {
  it("is entered when the order is opened, shown on it and matched by Find order, offline", async () => {
    await offline();
    await openOrderFor(" BT-12 ");
    expect((await screen.findByRole("heading", { name: "Order FD1-00001" })).closest("aside")?.textContent).toContain(
      "External ID BT-12",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    await press("New order");
    await screen.findByRole("heading", { name: "Order FD1-00002" });

    await type("Find order", "bt-12");
    expect(listed()).toEqual([expect.stringContaining("BT-12")]);
  });

  it("is refused while another open order holds it, and free once that one is paid", async () => {
    await offline();
    await openOrderFor("BT-12");
    await press("Ball 250.50");
    await openOrderFor("bt-12");
    expect((await screen.findByRole("alert")).textContent).toBe("Order FD1-00001 already has this external ID");
    await press("Cancel");
    expect(listed()).toHaveLength(1);

    await press("FD1-00001 · 250.50");
    await type("Cash received", "250.50");
    await press("Pay");
    await screen.findByText("Change 0.00");
    await openOrderFor("BT-12");
    expect(await screen.findByRole("heading", { name: "Order FD1-00002" })).toBeTruthy();
  });
});
