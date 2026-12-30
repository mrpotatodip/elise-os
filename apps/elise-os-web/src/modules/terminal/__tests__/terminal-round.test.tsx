import { render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { IDS } from "./fake-copy.ts";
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
const offline = async (permissions = ["round.mark"], feeSkuIds: string[] = []) => {
  const api = fakeApi();
  api.ana.permissions.push(...permissions);
  const caddies = [{ id: CADDIE, name: "Cai Santos", number: "12", status: "active" as const }];
  const golf = { passports: [], caddies, closedOrders: [], lostKeySkuId: null, feeSkuIds };
  api.data.copy = { ...api.data.copy, golf };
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

const openPassport = async (caddieId = CADDIE, holes = "") => {
  await press("New passport");
  await press("New customer");
  await type("Customer name", "Pat Cruz");
  await press("Add customer");
  await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
  await type("Paper serial", "A-0001");
  await type("Caddie", caddieId);
  if (holes !== "") await type("Holes", holes);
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
    expect(sent.map((command) => ("body" in command ? command.body : null))).toEqual([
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
    await waitFor(() => expect(api.received.at(-1)).toMatchObject({ body: { state: "partial", holesPlayed: 7 } }));
  });

  it("is not started with no caddie, and can be cancelled", async () => {
    await offline();
    await openPassport("");
    await press("Start round");
    expect((await screen.findByRole("alert")).textContent).toBe("A round needs a caddie before it starts");
    await press("Cancel round");
    await shows("Round: Cancelled");
  });

  it("voids the fees sold on it when cancelled offline", async () => {
    await offline(["round.mark"], [IDS.ball]);
    await openPassport();
    await press(/^Ball/u);
    await shows("Total 250.50");
    await press("Cancel round");
    await shows("Round: Cancelled");
    await shows("Total 0.00");
    expect(listed()).toHaveLength(1);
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

  it("voids a fee added after payment, and keeps the paid one, when cancelled offline", async () => {
    await offline(["round.mark"], [IDS.ball]);
    await openPassport();
    await press(/^Ball/u);
    await shows("Total 250.50");
    await type("Cash received", "250.50");
    await press("Pay");
    await waitFor(() => expect(listed()).toHaveLength(1));
    await press("FD1-00001 · 0.00");
    // -----
    // A key out keeps the passport at the register once its round ends.
    // -----
    await type("Locker key", "12");
    await press("Give key");
    await screen.findByText("Key 12 is out");
    await press(/^Ball/u);
    await shows("Total 501.00");
    await press("Cancel round");
    await shows("Round: Cancelled");
    await shows("Total 250.50");
  });

  it("voids a fee added after the round was cancelled", async () => {
    await offline(["round.mark"], [IDS.ball]);
    await openPassport();
    await press("Cancel round");
    await shows("Round: Cancelled");
    await press(/^Ball/u);
    await screen.findByText(/^Add Ball.* to FD1-00001/u);
    await shows("Total 0.00");
    expect(listed()).toHaveLength(1);
  });

  it("is extended from 9 to 18 holes offline, and the holes are sent", async () => {
    const api = await offline([]);
    await openPassport(CADDIE, "9");
    await shows("Round: Checked in, 9 holes");
    expect(screen.queryByRole("button", { name: "Extend to 9 holes" })).toBeNull();
    await press("Extend to 18 holes");
    await shows("Round: Checked in, 18 holes");
    expect(screen.queryByRole("button", { name: "Extend to 18 holes" })).toBeNull();

    connection(api.network, false);
    await waitFor(() => expect(api.received.at(-1)).toMatchObject({ type: "golf.extend_round", body: { holes: 18 } }));
    await shows("Round: Checked in, 18 holes");
  });

  it("is not extended once it ends", async () => {
    await offline();
    await openPassport(CADDIE, "9");
    await press("Cancel round");
    await shows("Round: Cancelled");
    expect(screen.queryByRole("button", { name: /^Extend/u })).toBeNull();
  });

  it("is not marked by staff without the round permission", async () => {
    await offline([]);
    await openPassport();
    await press("Start round");
    expect((await screen.findByRole("alert")).textContent).toBe("Your permission role does not allow this");
  });

  it("stays when voided until its round is cancelled, and keeps its paper serial", async () => {
    await offline();
    await openPassport();
    await press("Void order");
    await type("Reason", "Guest left");
    await press("Void order");
    // -----
    // The voided order closes once the void is queued. A form opened before that
    // would close with it.
    // -----
    await waitFor(() => expect(screen.queryByRole("heading", { name: /^Order / })).toBeNull());
    expect(listed()).toHaveLength(1);

    await press("New passport");
    await press("New customer");
    await type("Customer name", "Lee Tan");
    await press("Add customer");
    await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
    await type("Paper serial", "A-0001");
    await press("Open passport");
    expect((await screen.findByRole("alert")).textContent).toContain("already has this paper serial");

    await press("FD1-00001 · 0.00");
    await shows("This passport is void");
    expect(screen.queryByRole("button", { name: /^Void/u })).toBeNull();
    await press(/^Ball/u);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("This order is void"));
    await press("Cancel round");
    await waitFor(() => expect(listed()).toHaveLength(0));
  });
});
