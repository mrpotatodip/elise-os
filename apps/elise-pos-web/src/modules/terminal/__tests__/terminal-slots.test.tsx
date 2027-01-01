import type { QueuedCommand, TerminalCopy } from "@repo/contracts";
import { render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { WEB_MODULES } from "#/wiring";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { fakeRegister } from "./fake-register.tsx";
import { CopyPartSchema, fakeCommand, fakeOpenCommand, stampOf } from "./fake-module.ts";
import { cleanup, connection, press, signIn, type } from "./till.ts";

const modules = { ...WEB_MODULES, fake: { terminal: fakeRegister("fake") } };

afterEach(cleanup);

// -----
// Paired, signed in, with a shift open and then the network off. `fake` is the
// fake module's part of the terminal copy: null while it is off.
// -----
const offline = async (fake: { readonly stamped: string[] } | null) => {
  const api = fakeApi({
    commands: [fakeCommand("fake"), fakeOpenCommand("fake")],
    accepted: (copy: TerminalCopy, command: QueuedCommand) => {
      const stamp = stampOf(command, "fake");
      if (stamp === null) return null;
      const part = CopyPartSchema.parse(Object.entries(copy).find(([key]) => key === "fake")?.[1]);
      return Object.assign({ ...copy }, { fake: { stamped: [...(part?.stamped ?? []), stamp.orderId] } });
    },
  });
  api.data.copy = Object.assign({ ...api.data.copy }, { fake });
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} modules={modules} />);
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

const openOrder = async (number: string) => {
  await press("New order");
  await screen.findByRole("heading", { name: `Order ${number}` });
};

const stamp = async () => {
  await press("Open in Stamp board");
  await press("Stamp");
  await screen.findByText("1 stamped");
  await press("Open order");
};

const tab = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-current");

describe("a module's summary of an order at the register", () => {
  it("shows on the order with the module's words for it", async () => {
    await offline({ stamped: [] });
    await openOrder("FD1-00001");
    expect(screen.queryByLabelText("Card number")).toBeNull();
    await stamp();
    expect(await screen.findByText("Stamps: 1")).toBeDefined();
    await type("Card number", "77");
    await press(/^Ball /u);
    expect(await screen.findByText("Card 77")).toBeDefined();
  });

  it("leaves nothing while the module is off", async () => {
    await offline(null);
    await openOrder("FD1-00001");
    expect(
      screen.getByRole("heading", { name: "Order FD1-00001" }).parentElement?.parentElement?.children,
    ).toHaveLength(1);
  });
});

const list = () => within(screen.getByRole("region", { name: "Orders" })).getAllByRole("listitem");

describe("a module's order search at the register", () => {
  it("lists and finds an order by what the module answers for it", async () => {
    await offline({ stamped: [] });
    await openOrder("FD1-00001");
    await stamp();
    await screen.findByText("Stamps: 1");
    await openOrder("FD1-00002");
    expect(list()).toHaveLength(2);
    await type("Find order", "card-1");
    expect(list().map((item) => item.textContent)).toEqual([expect.stringContaining("CARD-1")]);
  });
});

describe("a module's full screen at the register", () => {
  it("is a tab beside selling, and keeps the order chosen there", async () => {
    await offline({ stamped: [] });
    await openOrder("FD1-00001");
    expect(tab("Sell")).toBe("page");
    await press("Stamp board");
    expect(tab("Stamp board")).toBe("page");
    expect(screen.getByText("0 stamped")).toBeDefined();
    expect(screen.queryByRole("region", { name: "Orders" })).toBeNull();
    await press("Sell");
    expect(screen.getByRole("heading", { name: "Order FD1-00001" })).toBeDefined();
  });

  it("opens on the order it was opened from", async () => {
    await offline({ stamped: [] });
    await openOrder("FD1-00001");
    await openOrder("FD1-00002");
    await press("Open in Stamp board");
    await press("Stamp");
    await screen.findByText("1 stamped");
    await press("Open order");
    expect(await screen.findByRole("heading", { name: "Order FD1-00002" })).toBeDefined();
    expect(screen.getByText("Stamps: 1")).toBeDefined();
  });

  it("is not offered while the module is off", async () => {
    await offline(null);
    expect(screen.queryByRole("button", { name: "Stamp board" })).toBeNull();
  });

  it("closes when the module is switched off", async () => {
    const api = await offline({ stamped: [] });
    await press("Stamp board");
    api.data.copy = Object.assign({ ...api.data.copy }, { fake: null });
    connection(api.network, false);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Stamp board" })).toBeNull());
    expect(screen.getByRole("region", { name: "Orders" })).toBeDefined();
    expect(screen.queryByRole("navigation", { name: "Screens" })).toBeNull();
  });
});

describe("a module's refusal of an order joined to a payment", () => {
  it("holds the whole payment and names that order", async () => {
    await offline({ stamped: [] });
    await openOrder("FD1-00001");
    await press(/^Ball /u);
    await openOrder("FD1-00002");
    await press(/^Ball /u);
    await stamp();
    await press("Add orders");
    await press(/FD1-00001/u);
    await press("Done");
    expect((await screen.findByRole("alert")).textContent).toBe("FD1-00001: Stamp the order first");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Pay" }).disabled).toBe(true);
  });
});

describe("an order started on a module's screen", () => {
  it("opens for selling, offline", async () => {
    await offline({ stamped: [] });
    await press("Stamp board");
    await press("Open stamp card");
    expect(await screen.findByRole("heading", { name: "Order FD1-00001" })).toBeDefined();
    expect(tab("Sell")).toBe("page");
  });
});
