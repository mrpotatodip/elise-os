import { render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, newPassport, payCash, press, signIn, toOrder, type } from "./till.ts";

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

const bags = () => screen.getByRole("list", { name: "Dropped bags" });

const toBags = async () => {
  await press("Front desk");
  await press("Bag drop");
};

const dropBag = async (bagTag: string) => {
  await type("Bag tag", bagTag);
  await type("Clubs", "14");
  await press("Record bag");
  await waitFor(() => expect(within(bags()).getByText(`Tag ${bagTag}`)).toBeDefined());
};

// -----
// Paired, signed in, with a shift open and then the network off.
// -----
const offline = async () => {
  const api = fakeApi();
  const golf = {
    passports: [],
    caddies: [],
    members: [],
    bags: [],
    closedOrders: [],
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
  await screen.findByRole("button", { name: "New order" });
  return api;
};

describe("a bag released at the caddie house", () => {
  it("once its player has paid, with the clubs counted again, and frees the tag, offline", async () => {
    const api = await offline();
    await toBags();
    await dropBag("31");
    await press("Passports");
    await newPassport();
    await press("New customer");
    await type("Customer name", "Pat Cruz");
    await press("Add customer");
    await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
    await type("Paper serial", "A-0001");
    await press("Tag 31");
    await press("Open passport");
    await toOrder();
    await press(/^Ball/u);
    await toBags();
    await waitFor(() => expect(bags().textContent).toContain("Not paid"));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Release tag 31" }).disabled).toBe(true);

    await press("Sell");
    await press("FD1-00001 · 250.50");
    await payCash("250.50");
    await toBags();
    await waitFor(() => expect(bags().textContent).toContain("Paid"));
    await press("Release tag 31");
    await type("Clubs counted now", "13");
    expect(screen.getByText("The bag drop counted 14 clubs.")).toBeDefined();
    await press("Confirm release");
    expect((await screen.findByRole("status")).textContent).toBe(
      "Tag 31 released. Clubs counted: 13. The bag drop counted 14.",
    );
    await screen.findByText("No bags dropped yet.");
    await dropBag("31");

    connection(api.network, false);
    await waitFor(() => expect(api.received.filter((command) => command.type === "golf.drop_bag")).toHaveLength(2));
    const types = api.received.map((command) => command.type);
    expect(types.indexOf("payment.record")).toBeLessThan(types.indexOf("golf.release_bag"));
    expect(api.received.find((command) => command.type === "golf.release_bag")?.body).toEqual({ clubs: 13 });
  });

  it("with no passport, once the clubs are counted", async () => {
    await offline();
    await toBags();
    await dropBag("7");
    expect(bags().textContent).toContain("No passport");
    await press("Release tag 7");
    await press("Confirm release");
    expect((await screen.findByRole("alert")).textContent).toBe("Count the clubs: 1 to 99");
    await type("Clubs counted now", "14");
    await press("Confirm release");
    await screen.findByText("Tag 7 released. Clubs counted: 14.");
  });
});
