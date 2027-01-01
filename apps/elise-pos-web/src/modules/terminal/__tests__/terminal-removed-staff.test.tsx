import { render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, press, signIn, type } from "./till.ts";

afterEach(cleanup);

const open = async () => {
  const api = fakeApi();
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  return api;
};

const openShift = async () => {
  await type("Opening float", "500");
  await press("Open shift");
};

const signedIn = () => screen.queryByRole("heading", { name: "Ana Reyes is signed in" });

describe("a sync that removes the signed-in staff member from the terminal copy", () => {
  it("returns to the staff list, says why, and still sends what they queued", async () => {
    const api = await open();
    connection(api.network, true);
    await openShift();
    await screen.findByRole("button", { name: "Order for customer" });
    api.ana.ended = true;
    connection(api.network, false);

    expect(await screen.findByRole("heading", { name: "Hi there, who’s signing in?" })).toBeTruthy();
    expect(
      screen.getByText(
        "Ana Reyes, you were signed out because you can no longer sign in on this terminal. Ask a manager why.",
      ),
    ).toBeTruthy();
    expect(signedIn()).toBeNull();
    await waitFor(() => expect(api.received.map((command) => command.type)).toEqual(["shift.open"]));
  });

  it("signs nobody out while there is no connection", async () => {
    const api = await open();
    connection(api.network, true);
    api.ana.ended = true;
    await openShift();
    expect(await screen.findByRole("button", { name: "Order for customer" })).toBeTruthy();
    expect(signedIn()).toBeTruthy();
  });
});
