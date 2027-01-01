import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { deviceStore } from "../utils/terminal-device-store.ts";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { partPaidShare, withPersonRule } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import { actions, choose, chosenIn, cleanup, connection, payCash, press, signIn, signOut, type } from "./till.ts";

afterEach(cleanup);

const device = () => ({ databases: new IDBFactory(), locks: fakeLocks() });

const open = (api: ReturnType<typeof fakeApi>, on: ReturnType<typeof device>) =>
  render(<TerminalMain send={api.send} databases={on.databases} locks={on.locks} />);

// -----
// A paired terminal with its terminal copy downloaded and Ana signed in.
// -----
const atTheTill = async (api: ReturnType<typeof fakeApi> = fakeApi(), on = device()) => {
  const view = open(api, on);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  return { api, on, view };
};

const openShift = async (float: string) => {
  await type("Opening float", float);
  await press("Open shift");
  await screen.findByRole("button", { name: "New order" });
};

const sellABall = async () => {
  await press("New order");
  await press("Ball 250.50");
};

describe("selling with the network off", () => {
  it("opens a shift and an order, and prices a line from the terminal copy", async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("500");
    await sellABall();
    expect(await screen.findByRole("heading", { name: "Order FD1-00001" })).toBeTruthy();
    expect(await screen.findByText("1 × Ball")).toBeTruthy();
    expect(screen.getByText("Total 250.50")).toBeTruthy();
    expect(api.received).toEqual([]);
  });

  it("takes a cash payment with change and closes the shift", async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("500");
    await sellABall();
    await payCash("300");
    expect((await screen.findByText("Change 49.50")).textContent).toBe("Change 49.50");
    expect(screen.queryByRole("button", { name: /FD1-00001 ·/u })).toBeNull();

    await press("Close shift");
    await type("Counted cash", "750.50");
    await type("Reason", "Counted at handover");
    await press("Review count");
    await press("Close shift");
    expect(await screen.findByRole("button", { name: "Open shift" })).toBeTruthy();
    expect(actions()).toEqual([
      "Close shift · waiting",
      "Cash payment 250.50 for FD1-00001 · waiting",
      "Add Ball to FD1-00001 · waiting",
      "Open order FD1-00001 · waiting",
      "Open shift · waiting",
    ]);
  });
});

describe("sending the queue", () => {
  it("tells the server which price data version the terminal holds", async () => {
    const { api } = await atTheTill();
    await openShift("500");
    await waitFor(() => expect(api.received).toHaveLength(1));
    expect(api.heldVersions.at(-1)).toBe(api.data.copy.prices.version);
  });
});

describe("an order changed in another tab", () => {
  it("gives the change for what was taken, not for what the screen last showed", async () => {
    const on = device();
    const { api, view } = await atTheTill(fakeApi(), on);
    connection(api.network, true);
    await openShift("0");
    await sellABall();
    await screen.findByText("1 × Ball");
    const second = open(api, on);
    connection(api.network, false);
    const other = within(second.container);
    await other.findByRole("heading", { name: "Ana Reyes is signed in" });
    connection(api.network, true);
    fireEvent.click(await other.findByRole("button", { name: /FD1-00001 ·/u }));
    fireEvent.click(await other.findByRole("button", { name: "Ball 250.50" }));
    await waitFor(() => expect(second.container.textContent).toContain("Total 501.00"));

    const first = within(view.container);
    // -----
    // The sheet is drawn outside the tab's own container.
    // -----
    fireEvent.click(first.getByRole("button", { name: "Pay" }));
    fireEvent.change(await screen.findByLabelText("Cash received"), { target: { value: "600" } });
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
    expect(await first.findByText("Change 99.00")).toBeTruthy();
  });
});

describe("when the network returns", () => {
  it("sends the queue in order and shows each action sent or refused with its reason", async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("0");
    await sellABall();
    await screen.findByText("1 × Ball");
    api.refusals.set("order.add_line", "PRICE_DATA_STALE");
    connection(api.network, false);

    await waitFor(() => expect(actions()[0]).toContain("refused"));
    expect(api.received.map((command) => command.type)).toEqual(["shift.open", "order.open", "order.add_line"]);
    expect(actions()).toEqual([
      "Add Ball to FD1-00001 · refused: the prices were older than this terminal's last download",
      "Open order FD1-00001 · sent",
      "Open shift · sent",
    ]);
    await waitFor(() => expect(screen.queryByText("1 × Ball")).toBeNull());
  });

  it("keeps what was sent and drops what was refused while no new terminal copy arrives", async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("0");
    await sellABall();
    await screen.findByText("1 × Ball");
    api.refusals.set("order.add_line", "PRICE_DATA_STALE");
    api.network.noCopy = true;
    connection(api.network, false);

    await waitFor(() => expect(actions()[0]).toContain("refused"));
    await waitFor(() => expect(screen.queryByText("1 × Ball")).toBeNull());
    expect(screen.getByRole("heading", { name: "Order FD1-00001" })).toBeTruthy();
    expect(screen.getByText("Total 0.00")).toBeTruthy();
  });

  it("sends at once though a send from before the reconnect has not ended", async () => {
    const api = fakeApi();
    const dropped: (() => void)[] = [];
    const send = api.send;
    api.send = (input, init) => {
      if (!api.network.offline || String(input) !== "/api/terminal/sync") return send(input, init);
      return new Promise((_, reject) => dropped.push(() => reject(new TypeError("Failed to fetch"))));
    };
    await atTheTill(api);
    connection(api.network, true);
    await openShift("0");
    await waitFor(() => expect(dropped).toHaveLength(1));

    connection(api.network, false);
    for (const drop of dropped) drop();
    await waitFor(() => expect(actions()).toEqual(["Open shift · sent"]));
  });

  it("sends the queue before it downloads a new terminal copy", async () => {
    const api = fakeApi();
    const calls: string[] = [];
    const send = api.send;
    api.send = async (input, init) => {
      const answer = await send(input, init);
      calls.push(String(input));
      return answer;
    };
    await atTheTill(api);
    connection(api.network, true);
    await openShift("0");
    calls.length = 0;
    connection(api.network, false);

    await waitFor(() => expect(calls).toContain("/api/terminal/copy"));
    expect(calls.indexOf("/api/terminal/sync")).toBeLessThan(calls.indexOf("/api/terminal/copy"));
    expect(calls.indexOf("/api/terminal/sync")).toBeGreaterThanOrEqual(0);
  });

  it("sends the queue once when two tabs are open", async () => {
    const on = device();
    const { api, view } = await atTheTill(fakeApi(), on);
    const second = open(api, on);
    await within(second.container).findByRole("heading", { name: "Ana Reyes is signed in" });
    connection(api.network, true);
    const firstTab = within(view.container);
    fireEvent.change(firstTab.getByLabelText("Opening float"), { target: { value: "0" } });
    fireEvent.click(firstTab.getByRole("button", { name: "Open shift" }));
    await within(view.container).findByRole("button", { name: "New order" });

    connection(api.network, false);
    await waitFor(() => expect(screen.getAllByText("Open shift · sent")).toHaveLength(2), { timeout: 8000 });
    expect(api.received.map((command) => command.type)).toEqual(["shift.open"]);
  }, 15_000);
});

describe("a queue that is not empty", () => {
  it("lets a cashier sign out, and blocks unpairing until it is sent", async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("0");
    await signOut();
    const unpair = await screen.findByRole("button", { name: "Unpair this terminal" });
    expect(unpair.hasAttribute("disabled")).toBe(true);
    expect(actions()).toEqual(["Open shift · waiting"]);

    connection(api.network, false);
    await waitFor(() => expect(actions()).toEqual(["Open shift · sent"]));
    await press("Unpair this terminal");
    await press("Yes, unpair");
    expect(await screen.findByLabelText("Pairing code")).toBeTruthy();
  });

  it("keeps a revoked terminal from being paired again while actions are unsent", async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("0");
    api.revoke();
    connection(api.network, false);

    expect(await screen.findByRole("heading", { name: "This terminal is no longer paired" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pair again" }).hasAttribute("disabled")).toBe(true);
    expect(actions()).toEqual(["Open shift · waiting"]);
  });
});

describe("a refused action", () => {
  it("stays marked until a signed-in cashier says they have seen it", async () => {
    const { api, on, view } = await atTheTill();
    api.refusals.set("shift.open", "SHIFT_ALREADY_OPEN");
    await type("Opening float", "0");
    await press("Open shift");
    await waitFor(() => expect(actions()[0]).toContain("refused"));
    await signOut();
    expect(screen.queryByRole("button", { name: "Seen" })).toBeNull();

    await signIn();
    await press("Seen");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Seen" })).toBeNull());
    view.unmount();
    open(api, on);
    await screen.findByRole("heading", { name: "Ana Reyes is signed in" });
    await waitFor(() => expect(actions()).toEqual(["Open shift · refused: a shift was already open"]));
    expect(screen.queryByRole("button", { name: "Seen" })).toBeNull();
  });
});

describe("the sync status popover", () => {
  const opened = async () => {
    const { api } = await atTheTill();
    connection(api.network, true);
    await openShift("0");
    const summary = (await screen.findByText(/not synced/u, { selector: "summary *" })).closest("summary");
    const popover = summary?.closest("details");
    if (!summary || !popover) throw new Error("No sync status popover");
    fireEvent.click(summary);
    popover.open = true;
    return { summary, popover };
  };

  it("closes on Escape", async () => {
    const { summary, popover } = await opened();
    fireEvent.keyDown(summary, { key: "Escape" });
    expect(popover.open).toBe(false);
  });

  it("takes focus when tapped, so a tap outside closes it", async () => {
    const { summary, popover } = await opened();
    expect(document.activeElement).toBe(summary);
    fireEvent.blur(summary, { relatedTarget: null });
    expect(popover.open).toBe(false);
  });
});

describe("an item that needs a person, for an organisation, with no connection", () => {
  const organisation = { id: "01900000-0000-7000-8000-000000000030", name: "Acme", customerGroupId: null };

  it.each(["item", "choice", "bundle part"] as const)("refuses the sale when the %s needs one", async (needs) => {
    const api = fakeApi();
    api.data.copy = {
      ...withPersonRule(api.data.copy, needs),
      customers: [{ ...organisation, kind: "organisation" }],
    };
    await atTheTill(api);
    connection(api.network, true);
    await openShift("0");
    await press("Order for customer");
    await choose("Customer", organisation.name);
    await press("Open order");
    await press("Ball 250.50");
    if (needs === "choice") {
      await press("Engraving");
      await press("Add Ball");
    }
    expect((await screen.findByRole("alert")).textContent).toBe("This item needs a named person on the order");
    expect(actions()).toEqual(["Open order FD1-00001 · waiting", "Open shift · waiting"]);
  });
});

describe("closing a shift", () => {
  it("shows the variance once the server has the count", async () => {
    const { api } = await atTheTill();
    await openShift("500");
    connection(api.network, true);
    await press("Close shift");
    await type("Counted cash", "490");
    await type("Reason", "Short a note");
    await press("Review count");
    await press("Close shift");
    expect(await screen.findByText("The variance shows once the close is sent.")).toBeTruthy();
    expect(screen.queryByText(/variance -/u)).toBeNull();

    connection(api.network, false);
    expect(await screen.findByText("Counted 490.00, expected 500.00, variance -10.00")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Shift closed" })).toBeTruthy();
    expect(screen.getByText("Short 10.00")).toBeTruthy();
    expect(screen.getByText("Reason: Short a note")).toBeTruthy();
    expect(screen.queryByText("The variance shows once the close is sent.")).toBeNull();
  });
});

describe("a revoked terminal", () => {
  const revoked = async () => {
    const till = await atTheTill();
    await openShift("0");
    await signOut();
    connection(till.api.network, true);
    till.api.revoke();
    connection(till.api.network, false);
    await screen.findByRole("heading", { name: "This terminal is no longer paired" });
    return till;
  };

  it("stays revoked when opened again with no connection", async () => {
    const { api, on, view } = await revoked();
    view.unmount();
    connection(api.network, true);
    open(api, on);
    expect(await screen.findByRole("heading", { name: "This terminal is no longer paired" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ana Reyes/u })).toBeNull();
  });

  it("sells again once paired again", async () => {
    const { api } = await revoked();
    await press("Pair again");
    api.allow();
    await type("Pairing code", PAIRING_CODE);
    await press("Pair");
    expect(await screen.findByRole("button", { name: /Ana Reyes/u })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "This terminal is no longer paired" })).toBeNull();
  });

  it("queues nothing from a tab that has not heard of it yet", async () => {
    const { api, on } = await atTheTill();
    await openShift("0");
    connection(api.network, true);
    await deviceStore(on.databases).markRevoked();
    await press("New order");
    expect(await screen.findByRole("heading", { name: "This terminal is no longer paired" })).toBeTruthy();
    expect((await deviceStore(on.databases).readTill()).queue.map((entry) => entry.command.type)).toEqual([
      "shift.open",
    ]);
  });
});

describe("order numbers", () => {
  it("counts up from the terminal code with no connection, and keeps counting after a reload", async () => {
    const { api, on, view } = await atTheTill();
    await openShift("0");
    await press("New order");
    await screen.findByRole("heading", { name: "Order FD1-00001" });
    view.unmount();

    open(api, on);
    await screen.findByRole("heading", { name: "Ana Reyes is signed in" });
    connection(api.network, true);
    await press("New order");
    expect(await screen.findByRole("heading", { name: "Order FD1-00002" })).toBeTruthy();
  });
});

const addCustomer = async (name: string) => {
  await press("Order for customer");
  await press("New customer");
  await type("Customer name", name);
  await press("Add customer");
};

const chosenCustomer = async (name: string) => waitFor(() => expect(chosenIn("Customer")).toBe(name));

describe("a customer added at the counter", () => {
  it("is chosen for the new order, and sent before it", async () => {
    const { api } = await atTheTill();
    await openShift("0");
    await addCustomer("  Dan Uy ");
    await chosenCustomer("Dan Uy");
    await press("Open order");
    expect(await screen.findByRole("button", { name: /FD1-00001 ·/u })).toBeTruthy();
    expect(screen.getByRole("button", { name: /FD1-00001 ·/u }).textContent).toContain("Dan Uy");

    await waitFor(() => expect(api.received).toHaveLength(3));
    const [, added, opened] = api.received;
    expect(added).toMatchObject({ type: "customer.add", body: { name: "Dan Uy" } });
    expect(opened).toMatchObject({
      type: "order.open",
      body: { customerId: added?.type === "customer.add" ? added.body.partyId : "no customer" },
    });
  });

  it("is sold to at once with no connection, at the default customer group's price", async () => {
    const api = fakeApi();
    const group = { id: "01900000-0000-7000-8000-000000000040", key: "member", name: "Member", isDefault: true };
    const { prices } = api.data.copy;
    const rows = prices.rows.flatMap((row) => [
      row,
      { ...row, id: "01900000-0000-7000-8000-000000000041", price: 20000, customerGroupId: group.id },
    ]);
    api.data.copy = { ...api.data.copy, customerGroups: [group], prices: { ...prices, rows } };
    await atTheTill(api);
    connection(api.network, true);
    await openShift("0");
    await addCustomer("Dan Uy");
    await chosenCustomer("Dan Uy");
    await press("Open order");
    await press("Ball 200.00");
    expect(await screen.findByText("Total 200.00")).toBeTruthy();
    expect(api.received).toEqual([]);

    connection(api.network, false);
    await waitFor(() => expect(api.received).toHaveLength(4));
    expect(api.received.map((command) => command.type)).toEqual([
      "shift.open",
      "customer.add",
      "order.open",
      "order.add_line",
    ]);
  });

  it("shows why it was refused, and is not put on a later order", async () => {
    const { api } = await atTheTill();
    await openShift("0");
    api.refusals.set("customer.add", "COMMAND_FAILED");
    await addCustomer("Dan Uy");
    await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());

    await press("Cancel");
    await waitFor(() => expect(actions()[0]).toBe("Add customer Dan Uy · refused: the server could not record it"));
    await press("New order");
    await waitFor(() => expect(api.received.at(-1)?.type).toBe("order.open"));
    expect(api.received.at(-1)).toMatchObject({ body: { customerId: null } });
  });
});

describe("what cannot be paid at the till", () => {
  it("says there is no tender type until a manager adds one", async () => {
    const api = fakeApi();
    api.data.copy = { ...api.data.copy, tenderTypes: [] };
    await atTheTill(api);
    await openShift("0");
    await sellABall();
    expect((await screen.findByRole("alert")).textContent).toContain("No tender type yet");
    expect(screen.queryByRole("button", { name: "Pay" })).toBeNull();
  });

  it("shows a part-paid order's due amount and a share split off by amount", async () => {
    const api = fakeApi();
    api.data.copy = { ...api.data.copy, openOrders: [partPaidShare()] };
    await atTheTill(api);
    await openShift("0");
    await press("FD2-00004 · 50.00");
    expect(await screen.findByText("Share of Ball")).toBeTruthy();
    expect(screen.getByText("Paid 100.00, due 50.00")).toBeTruthy();
  });
});
