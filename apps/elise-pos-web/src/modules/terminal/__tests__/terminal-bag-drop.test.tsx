import { render, screen, waitFor } from "@testing-library/react";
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

const dropped = () => [...screen.getByRole("list", { name: "Dropped bags" }).children].map((item) => item.textContent);

describe("the bag drop at the caddie house", () => {
  it("records a tag and its clubs, refuses a tag in use and finds bags by tag, offline", async () => {
    const api = fakeApi();
    const golf = {
      passports: [],
      bags: [],
      caddies: [],
      members: [],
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
    await press("Front desk");
    await press("Bag drop");
    expect(screen.getByText("No bags dropped yet.")).toBeDefined();

    await type("Bag tag", " 12 ");
    await type("Clubs", "0");
    await press("Record bag");
    expect((await screen.findByRole("alert")).textContent).toBe("Count the clubs: 1 to 99");
    await type("Clubs", "13");
    await press("Record bag");
    await waitFor(() =>
      expect(dropped()).toEqual([expect.stringMatching(/^Tag 12No passport13 clubs · .+ · 10:00Release$/u)]),
    );

    await type("Bag tag", "12");
    await type("Clubs", "1");
    await press("Record bag");
    expect((await screen.findByRole("alert")).textContent).toBe("Another bag has this tag");
    await type("Bag tag", "A-7");
    await press("Record bag");
    await waitFor(() => expect(dropped()).toHaveLength(2));
    await type("Find bag by tag", "a-");
    expect(dropped()).toEqual([expect.stringContaining("Tag A-7No passport1 club ·")]);

    connection(api.network, false);
    await waitFor(() => expect(api.received.filter((command) => command.type === "golf.drop_bag")).toHaveLength(2));
    expect(api.received.find((command) => command.type === "golf.drop_bag")?.body).toMatchObject({
      bagTag: "12",
      clubs: 13,
    });
  });
});
