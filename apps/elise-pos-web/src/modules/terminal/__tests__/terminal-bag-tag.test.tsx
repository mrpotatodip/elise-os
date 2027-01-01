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

const openPassport = async (player: string, paperSerial: string, orderNumber: string) => {
  await newPassport();
  await press("New customer");
  await type("Customer name", player);
  await press("Add customer");
  await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
  await type("Paper serial", paperSerial);
  await press("No bag");
  await press("Open passport");
  await screen.findByText(orderNumber, { selector: "dd" });
};

// -----
// The tag as saved: the passport's entry in the list shows it.
// -----
const passports = () => within(screen.getByRole("region", { name: "Passports" })).getByRole("list").textContent;

const panel = (orderNumber: string) =>
  screen.getByRole("heading", { name: `Order ${orderNumber}` }).closest("aside")?.textContent;

const tagIt = async (bagTag: string) => {
  await type("Bag tag", bagTag);
  await press("Save bag tag");
};

const listed = () =>
  within(screen.getByRole("region", { name: "Orders" }))
    .queryAllByRole("button", { name: / · / })
    .map((each) => each.getAttribute("aria-label")?.split(" · ")[0]);

describe("the bag tag at the register", () => {
  it("is typed on a passport offline, refused while another holds it, and finds the passport", async () => {
    const api = await offline();
    await openPassport("Pat Cruz", "A-0001", "FD1-00001");
    await tagIt(" BT-12 ");
    await waitFor(() => expect(passports()).toContain("BT-12"));

    await openPassport("Sam Reyes", "A-0002", "FD1-00002");
    await tagIt("bt-12");
    expect((await screen.findByRole("alert")).textContent).toBe("Passport 270115-FD1-001 already has this bag tag");

    await type("Find passport by tag, number, serial or player", "bt-12");
    expect(within(screen.getByRole("region", { name: "Passports" })).getAllByRole("listitem")).toHaveLength(1);
    await press("Sell");
    await type("Find order", "bt-12");
    expect(listed()).toEqual(["FD1-00001"]);
    await type("Find order", "270115-fd1-002");
    expect(listed()).toEqual(["FD1-00002"]);

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("golf.set_bag_tag"));
    const [sent] = api.received.filter((command) => command.type === "golf.set_bag_tag");
    expect(sent?.body).toEqual({ bagTag: "BT-12" });
  });

  it("comes from the dropped bag the passport is opened from, offline, and a bag serves one passport", async () => {
    const api = await offline();
    await press("Front desk");
    await press("Bag drop");
    await type("Bag tag", "BT-12");
    await type("Clubs", "14");
    await press("Record bag");
    await screen.findByRole("list", { name: "Dropped bags" });
    await press("Passports");
    await newPassport();
    await press("New customer");
    await type("Customer name", "Pat Cruz");
    await press("Add customer");
    await waitFor(() => expect(screen.queryByLabelText("Customer name")).toBeNull());
    await type("Paper serial", "A-0001");
    await press("Open passport");
    expect((await screen.findByRole("alert")).textContent).toBe("Choose a bag, or No bag");
    await press("Tag BT-12");
    await press("Open passport");
    await waitFor(() => expect(passports()).toContain("BT-12"));

    await newPassport();
    expect(screen.getByRole("button", { name: "No bag" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Tag BT-12" })).toBeNull();
    await press("Bag drop");
    expect(screen.getByRole("list", { name: "Dropped bags" }).textContent).toContain("With a passport");

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("golf.open_passport"));
    const [dropped] = api.received.filter((command) => command.type === "golf.drop_bag");
    const [opened] = api.received.filter((command) => command.type === "golf.open_passport");
    expect(opened?.body).toMatchObject({ bagDropId: dropped?.body.id });
    expect(api.received.map((command) => command.type)).not.toContain("golf.set_bag_tag");
  });

  it("keeps a paid passport found while its round has not ended, offline, and takes more items", async () => {
    const api = await offline();
    await openPassport("Pat Cruz", "A-0001", "FD1-00001");
    await tagIt("BT-12");
    await waitFor(() => expect(passports()).toContain("BT-12"));
    await toOrder();
    await press(/^Ball/u);
    await waitFor(() => expect(panel("FD1-00001")).toContain("Total 250.50"));
    await payCash("250.50");
    await waitFor(() => expect(listed()).toEqual(["FD1-00001"]));

    await press("FD1-00001 · 0.00");
    await press(/^Ball/u);
    await waitFor(() => expect(panel("FD1-00001")).toContain("Paid 250.50, due 250.50"));
    expect(screen.queryByRole("button", { name: "Pay" })).toBeNull();
    expect(panel("FD1-00001")).toContain("go on a linked order");

    connection(api.network, false);
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("payment.record"));
  });
});
