import { render, screen } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, press, signIn, type } from "./till.ts";

afterEach(cleanup);

// -----
// A ball on an order, with the network off and the pay sheet open.
// -----
const paying = async () => {
  const api = fakeApi();
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  connection(api.network, true);
  await type("Opening float", "0");
  await press("Open shift");
  await press("New order");
  await press(/^Ball /u);
  await screen.findByText("Total 250.50");
  await press("Pay");
  await screen.findByRole("dialog", { name: "Pay 250.50" });
};

const received = () => screen.getByLabelText<HTMLInputElement>("Cash received");
const record = () => screen.getByRole<HTMLButtonElement>("button", { name: "Record payment" });
const keys = async (...names: string[]) => {
  for (const name of names) await press(name);
};

describe("the cash pay sheet", () => {
  it("takes the cash from its keypad, without the device keyboard", async () => {
    await paying();
    expect(received().inputMode).toBe("none");

    await keys("2", "0", "0");
    expect(screen.getByText("Short by 50.50")).toBeTruthy();
    expect(record().disabled).toBe(true);

    await keys("Delete last digit", "Delete last digit", "Delete last digit", "1", "0", "0", "0");
    await keys("Decimal point", "5", "0", "9");
    expect(received().value).toBe("1,000.50");
    expect(screen.getByText("Change to give 750.00")).toBeTruthy();

    await press("Record payment");
    expect(await screen.findByText("Change 750.00")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("starts a new amount when a digit follows a quick amount", async () => {
    await paying();
    await press("500.00");
    expect(screen.getByText("Change to give 249.50")).toBeTruthy();
    await keys("3", "0", "0");
    expect(received().value).toBe("300");
  });

  it("closes without taking a payment", async () => {
    await paying();
    await keys("3", "0", "0");
    await press("Cancel");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/is paid/u)).toBeNull();
  });
});
