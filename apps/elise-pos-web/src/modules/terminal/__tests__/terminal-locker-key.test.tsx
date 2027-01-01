import { render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { IDS, withPaidPassport } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import {
  cancelRound,
  cleanup,
  connection,
  newPassport,
  canPayCash,
  payCash,
  press,
  roundIs,
  signIn,
  toOrder,
  toPassport,
  type,
} from "./till.ts";

afterEach(cleanup);

const KEY_OUT = "Locker key 12 is out: take it back or mark it lost";

// -----
// The New passport form with its player added and the network off.
// -----
const fillingIn = async (api: ReturnType<typeof fakeApi>, lostKeySkuId: string | null) => {
  const golf = {
    passports: [],
    caddies: [],
    members: [],
    bags: [],
    closedOrders: [],
    lostKeySkuId,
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
};

// -----
// A passport with one ball on it, opened with the network off. The lost-key SKU
// is the ball, so a lost key charges one more.
// -----
const checkedIn = async () => {
  const api = fakeApi();
  await fillingIn(api, IDS.ball);
  await type("Paper serial", "A-0001");
  await press("Open passport");
  await toOrder();
  await press(/^Ball/u);
  await toPassport();
  await type("Locker key", "12");
  await press("Give key");
  await screen.findByRole("button", { name: "Key returned" });
  await toOrder();
  return api;
};

const listed = () => within(screen.getByRole("region", { name: "Orders" })).queryAllByRole("button", { name: / · / });

// -----
// A passport paid at check-in, then lent a key, with the network off.
// -----
const paidWithKeyOut = async () => {
  const api = fakeApi();
  api.ana.permissions.push("round.mark");
  await fillingIn(api, null);
  await type("Paper serial", "A-0001");
  await press("Open passport");
  await toOrder();
  await press(/^Ball/u);
  await payCash("250.50");
  await waitFor(() => expect(listed()).toHaveLength(1));
  await press("FD1-00001 · 0.00");
  await toPassport();
  await type("Locker key", "12");
  await press("Give key");
  await screen.findByRole("button", { name: "Key returned" });
  return api;
};

const sentTypes = (api: ReturnType<typeof fakeApi>) => api.received.map((command) => command.type);

describe("a locker key at the register", () => {
  it("sits beside the cart number, which is changed and cleared offline", async () => {
    const api = fakeApi();
    api.ana.permissions.push("round.mark");
    await fillingIn(api, null);
    await type("Paper serial", "A-0001");
    await press("Open passport");
    await screen.findByRole("button", { name: "Save cart number" });
    await type("Cart number", "7");
    await press("Save cart number");
    await type("Cart number", "");
    await press("Save cart number");
    connection(api.network, false);
    await screen.findByText("Synced");
    const carts = api.received.filter((command) => command.type === "golf.set_cart");
    expect(carts).toMatchObject([{ body: { cartNumber: "7" } }, { body: { cartNumber: null } }]);
  });

  it("stops payment with a message until it is returned, offline", async () => {
    const api = await checkedIn();
    expect((await screen.findByRole("alert")).textContent).toBe(KEY_OUT);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Pay" }).disabled).toBe(true);

    await toPassport();
    await press("Key returned");
    await toOrder();
    await canPayCash();
    expect(screen.queryByText(KEY_OUT)).toBeNull();

    connection(api.network, false);
    await waitFor(() => expect(sentTypes(api)).toContain("golf.return_locker_key"));
    expect(sentTypes(api)).toContain("golf.lend_locker_key");
  });

  it("keeps a paid passport at the register once its round ends, until the key is back", async () => {
    await paidWithKeyOut();
    await cancelRound();
    await roundIs("Cancelled");
    await press("Sell");
    expect(listed()).toHaveLength(1);
    await press("FD1-00001 · 0.00");
    await toPassport();
    await press("Key returned");
    expect((await screen.findByRole("status")).textContent).toBe("Pat Cruz’s locker key is back. Passport closed.");
    await press("Sell");
    await waitFor(() => expect(listed()).toHaveLength(0));
  });

  it("lent on a paid passport stops payment of its linked order", async () => {
    const api = fakeApi();
    api.data.copy = withPaidPassport(api.data.copy);
    render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
    await type("Pairing code", PAIRING_CODE);
    await press("Pair");
    await signIn();
    await type("Opening float", "0");
    await press("Open shift");
    await press("FD2-00004-L1 · 150.00");
    expect((await screen.findByRole("alert")).textContent).toBe(KEY_OUT);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Pay" }).disabled).toBe(true);
  });

  it("marked lost adds the lost-key charge and lets the player pay", async () => {
    const api = await checkedIn();
    await toPassport();
    await press("Key lost");
    await press("Add charge");
    await toOrder();
    await canPayCash();
    expect(screen.queryByText(KEY_OUT)).toBeNull();
    expect(screen.getByText(/^Total /u).textContent).toBe("Total 501.00");

    connection(api.network, false);
    await waitFor(() => expect(sentTypes(api)).toContain("golf.lose_locker_key"));
    await waitFor(() => expect(screen.getByText(/^Total /u).textContent).toBe("Total 501.00"));
  });

  it("is typed on the new passport form with a bag tag, and both are sent after the passport opens, offline", async () => {
    const api = fakeApi();
    await fillingIn(api, null);
    await type("Bag tag", "BT-12");
    await type("Locker key", " 12 ");
    await type("Paper serial", "A-0001");
    await press("Open passport");
    await screen.findByText("Key 12 is out");
    await screen.findByRole("button", { name: "Key returned" });

    connection(api.network, false);
    await waitFor(() => expect(sentTypes(api)).toContain("golf.lend_locker_key"));
    const types = sentTypes(api);
    expect(types.indexOf("golf.open_passport")).toBeLessThan(types.indexOf("golf.lend_locker_key"));
    expect(types).toContain("golf.set_bag_tag");
    const [lent] = api.received.filter((command) => command.type === "golf.lend_locker_key");
    expect(lent?.body).toMatchObject({ keyNumber: "12" });
  });
});
