import { render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, press, signIn, type } from "./till.ts";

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

const CADDIE = "01900000-0000-7000-8000-0000000000c1";

// -----
// Paired, signed in, with a shift open and then the network off.
// -----
const offline = async (permissions = ["round.mark"]) => {
  const api = fakeApi();
  api.ana.permissions.push(...permissions);
  const caddies = [{ id: CADDIE, name: "Cai Santos", number: "12", status: "active" as const }];
  api.data.copy = { ...api.data.copy, golf: { passports: [], caddies, closedOrders: [] } };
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

const openPassport = async (caddieId = CADDIE) => {
  await press("New passport");
  await press("New customer");
  await type("Customer name", "Pat Cruz");
  await press("Add customer");
  await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
  await type("Paper serial", "A-0001");
  await type("Caddie", caddieId);
  await press("Open passport");
  await screen.findByRole("heading", { name: "Order FD1-00001" });
};

const panel = () => screen.getByRole("heading", { name: "Order FD1-00001" }).closest("aside")?.textContent;

const shows = (text: string) => waitFor(() => expect(panel()).toContain(text));

const listed = () =>
  within(screen.getByRole("region", { name: "Open orders" })).queryAllByRole("button", { name: / · / });

describe("the round of a passport at the register", () => {
  it("is started, rated and finished offline, and sent in that order", async () => {
    const api = await offline();
    await openPassport();
    await shows("Round: Checked in");
    expect(screen.queryByLabelText("Caddie rating")).toBeNull();
    await press("Start round");
    await shows("Round: Started");
    await type("Caddie rating", "good");
    await waitFor(() => expect(screen.getByDisplayValue("Good")).toBeDefined());
    await press("Finish round");
    await shows("Round: Finished");
    expect(screen.queryByRole("button", { name: "Cancel round" })).toBeNull();

    connection(api.network, false);
    await waitFor(() => expect(api.received.filter((command) => command.type === "golf.set_round")).toHaveLength(2));
    const sent = api.received.filter((command) => command.type.startsWith("golf.set_r"));
    expect(sent.map((command) => command.body)).toEqual([
      { state: "started" },
      { rating: "good" },
      { state: "finished" },
    ]);
    await shows("Round: Finished");
  });

  it("records the holes played when partial", async () => {
    const api = await offline();
    await openPassport();
    await press("Start round");
    await shows("Round: Started");
    await press("Mark partial");
    expect((await screen.findByRole("alert")).textContent).toBe("Type the holes played, 1 to 35");
    await type("Holes played", "7");
    await press("Mark partial");
    await shows("Round: Partial, 7 holes played");
    connection(api.network, false);
    await waitFor(() => expect(api.received.at(-1)?.body).toEqual({ state: "partial", holesPlayed: 7 }));
  });

  it("is not started with no caddie, and can be cancelled", async () => {
    await offline();
    await openPassport("");
    await press("Start round");
    expect((await screen.findByRole("alert")).textContent).toBe("A round needs a caddie before it starts");
    await press("Cancel round");
    await shows("Round: Cancelled");
  });

  it("leaves the register once it ends on a paid passport", async () => {
    await offline();
    await openPassport();
    await press("Start round");
    await shows("Round: Started");
    await press(/^Ball/u);
    await shows("Total 250.50");
    await type("Cash received", "250.50");
    await press("Pay");
    await waitFor(() => expect(listed()).toHaveLength(1));
    await press("FD1-00001 · 0.00");
    await press("Finish round");
    await waitFor(() => expect(listed()).toHaveLength(0));
  });

  it("is not marked by staff without the round permission", async () => {
    await offline([]);
    await openPassport();
    await press("Start round");
    expect((await screen.findByRole("alert")).textContent).toBe("Your permission role does not allow this");
  });

  it("can be cancelled on a void passport, which takes nothing more", async () => {
    const api = await offline();
    await openPassport();
    connection(api.network, false);
    await waitFor(() => expect(api.data.copy.golf?.passports).toHaveLength(1));
    const [order] = api.data.copy.openOrders;
    if (order === undefined || api.data.copy.golf === null) throw new Error("No passport was sent");
    const closedOrders = [{ ...order, status: "void" as const, paid: 0 }];
    api.data.copy = { ...api.data.copy, openOrders: [], golf: { ...api.data.copy.golf, closedOrders } };
    connection(api.network, true);
    connection(api.network, false);
    await shows("This passport is void");
    await press(/^Ball/u);
    expect((await screen.findByRole("alert")).textContent).toBe("This order is void");
    await press("Cancel round");
    await waitFor(() => expect(listed()).toHaveLength(0));
  });
});
