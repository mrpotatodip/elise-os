import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";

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
// before opening the menu.
// -----
export const signOut = async () => {
  await screen.findByRole("heading", { name: / is signed in$/u });
  await waitFor(() => {
    if (screen.queryByText("Loading…") !== null) throw new Error("Still loading");
  });
  await press(/, account$/u);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));
};

export const actions = () =>
  within(screen.getByRole("region", { name: "Actions" }))
    .queryAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent);
