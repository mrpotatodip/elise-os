import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

export { cleanup };

// -----
// What a browser does when the connection drops and returns.
// -----
export const connection = (network: { offline: boolean }, offline: boolean) => {
  network.offline = offline;
  window.dispatchEvent(new Event(offline ? "offline" : "online"));
};

export const press = async (name: string | RegExp) => {
  const button = await screen.findByRole("button", { name });
  await waitFor(() => {
    if (button.hasAttribute("disabled") || button.getAttribute("aria-disabled") === "true") {
      throw new Error("Still disabled");
    }
  });
  fireEvent.click(button);
};

export const type = async (label: string | RegExp, value: string) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });

// -----
// Pay opens the sheet, where the cash is entered and the payment recorded.
// -----
export const payCash = async (received: string) => {
  await press("Pay");
  await type("Cash received", received);
  await press("Record payment");
};

// -----
// Nothing holds the payment back: the sheet opens on cash.
// -----
export const canPayCash = async () => {
  // -----
  // A held payment draws another Pay button, disabled, so ask for it again.
  // -----
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Pay" }).disabled).toBe(false));
  await press("Pay");
  await screen.findByLabelText("Cash received");
  await press("Cancel");
};

// -----
// A dropdown's list is drawn once it is opened.
// -----
export const choose = async (label: string, option: string) => {
  fireEvent.click(await screen.findByRole("combobox", { name: label }));
  const chosen = await screen.findByRole("option", { name: option });
  fireEvent.pointerDown(chosen, { pointerType: "mouse" });
  fireEvent.click(chosen);
};

export const chosenIn = (label: string) => screen.getByRole("combobox", { name: label }).textContent;

export const enterPin = (pin: string, action = "Sign in") => {
  for (const digit of pin) fireEvent.click(screen.getByRole("button", { name: digit }));
  fireEvent.click(screen.getByRole("button", { name: action }));
};

export const signIn = async (name: RegExp = /Ana Reyes/u, pin = "4821") => {
  await press(name);
  enterPin(pin);
};

// -----
// The account menu is drawn again when the terminal copy loads, so wait for it
// before opening the menu. The open shift screen has a button in its place.
// -----
export const signOut = async () => {
  await screen.findByRole("heading", { name: / is signed in$/u });
  await waitFor(() => {
    if (screen.queryByText("Loading…") !== null) throw new Error("Still loading");
  });
  if (screen.queryByRole("button", { name: "Sign out" }) !== null) return press("Sign out");
  await press(/, account$/u);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
};

// -----
// From selling to the front desk and its new passport form.
// -----
export const newPassport = async () => {
  await press("Front desk");
  await press("New passport");
};

// -----
// The round's state, as the badge on the passport at the front desk has it.
// -----
export const roundIs = (state: string) =>
  waitFor(() => within(screen.getByRole("region", { name: "Passport" })).getByText(state));

// -----
// Cancelling a round asks first.
// -----
export const cancelRound = async () => {
  await press("Cancel round");
  await press("Yes, cancel round");
};

// -----
// A new order for a walk-in is one tap. A customer or an external ID is typed in
// a dialog.
// -----
export const openOrderFor = async (externalId: string) => {
  await press("Order for customer");
  await type("External ID", externalId);
  await press("Open order");
};

// -----
// Between an order and its passport: from the front desk to the order, and back.
// -----
export const toOrder = () => press("View order");

export const toPassport = () => press("Open in Front desk");

export const actions = () =>
  within(screen.getByRole("region", { name: "Actions" }))
    .queryAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent);
