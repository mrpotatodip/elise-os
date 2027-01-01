import { render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { IDS } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, newPassport, press, signIn, toOrder, type } from "./till.ts";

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

const QUESTION = "Green fee is already on this round. Add it again?";

const panel = () => screen.getByRole("heading", { name: "Order FD1-00001" }).closest("aside")?.textContent;

describe("a fee added twice at the register", () => {
  it("is asked about offline: Cancel adds nothing, Add again keeps the slip number", async () => {
    const api = fakeApi();
    const golf = {
      passports: [],
      closedOrders: [],
      caddies: [],
      members: [],
      bags: [],
      lostKeySkuId: null,
      feeSkuIds: [IDS.ball],
      feeSkus: [{ skuId: IDS.ball, chargeType: "green" as const }],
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
    await type("Paper serial", "A-0001");
    await press("No bag");
    await press("Open passport");
    await toOrder();
    await press(/^Ball /u);
    await waitFor(() => expect(panel()).toContain("Total 250.50"));
    expect(screen.queryByText(QUESTION)).toBeNull();

    await type("Slip number", "1042");
    await press(/^Ball /u);
    await screen.findByText(QUESTION);
    await press("Cancel");
    await waitFor(() => expect(screen.queryByText(QUESTION)).toBeNull());
    expect(panel()).toContain("Total 250.50");

    await type("Slip number", "1043");
    await press(/^Ball /u);
    await press("Add again");
    await waitFor(() => expect(panel()).toContain("Total 501.00"));

    connection(api.network, false);
    const added = () => api.received.filter((command) => command.type === "order.add_line");
    await waitFor(() => expect(added()).toHaveLength(2));
    expect(added()[1]?.body).toMatchObject({ note: "1043" });
  });
});
