import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { signOut } from "./till.ts";

afterEach(cleanup);

const open = (api: ReturnType<typeof fakeApi>, databases: IDBFactory) =>
  render(<TerminalMain send={api.send} databases={databases} locks={fakeLocks()} />);

const enterPairingCode = async (code: string) => {
  fireEvent.change(await screen.findByLabelText("Pairing code"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "Pair" }));
};

const openPaired = async (api: ReturnType<typeof fakeApi>) => {
  open(api, new IDBFactory());
  await enterPairingCode(PAIRING_CODE);
};

const chooseStaff = async (name: RegExp) => fireEvent.click(await screen.findByRole("button", { name }));

const enterPin = (pin: string) => {
  for (const digit of pin) fireEvent.click(screen.getByRole("button", { name: digit }));
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("an unpaired device", () => {
  it("opens to the pairing screen", async () => {
    open(fakeApi(), new IDBFactory());
    expect(await screen.findByRole("heading", { name: "Let’s pair this terminal" })).toBeTruthy();
    expect(screen.getByLabelText("Pairing code")).toBeTruthy();
  });

  it("pairs with a pairing code, shows the store and terminal code, and stays paired when reopened", async () => {
    const api = fakeApi();
    const databases = new IDBFactory();
    const first = open(api, databases);
    await enterPairingCode(PAIRING_CODE);
    expect(await screen.findByText("Harbour Shop")).toBeTruthy();
    expect(screen.getByText("FD1")).toBeTruthy();

    first.unmount();
    open(api, databases);
    expect(await screen.findByText("Harbour Shop")).toBeTruthy();
    expect(screen.queryByLabelText("Pairing code")).toBeNull();
  });
});

describe("pairing", () => {
  it("says a code did not work and stays on the pairing screen", async () => {
    open(fakeApi(), new IDBFactory());
    await enterPairingCode("0000000000");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That pairing code did not work. It may be mistyped, already used or more than a day old.",
    );
    expect(screen.getByLabelText("Pairing code")).toBeTruthy();
  });
});

describe("staff PIN sign-in", () => {
  it("lists the staff of the paired store and signs one in with their staff PIN", async () => {
    const api = fakeApi();
    await openPaired(api);
    fireEvent.click(await screen.findByRole("button", { name: /Ana Reyes/u }));
    enterPin("4821");
    expect(await screen.findByRole("heading", { name: "Ana Reyes is signed in" })).toBeTruthy();
    await screen.findByRole("button", { name: "Open shift" });
    await signOut();
    expect(await screen.findByRole("button", { name: /Ana Reyes$/u })).toBeTruthy();
  });
});

describe("a terminal whose store has no staff who can sign in", () => {
  it("says a manager sets a staff PIN", async () => {
    const api = fakeApi();
    api.ana.ended = true;
    api.ben.ended = true;
    await openPaired(api);
    expect(await screen.findByText(/Nobody can sign in here yet/u)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("a refused sign-in", () => {
  it("shows an error for a wrong staff PIN and lets them try again", async () => {
    await openPaired(fakeApi());
    await chooseStaff(/Ana Reyes/u);
    enterPin("1111");
    expect((await screen.findByRole("alert")).textContent).toBe("That staff PIN is wrong");
    enterPin("4821");
    expect(await screen.findByRole("heading", { name: "Ana Reyes is signed in" })).toBeTruthy();
  });

  it("asks a staff member whose staff PIN was reset to get a new one, and takes no PIN until then", async () => {
    const api = fakeApi();
    api.ana.pin = null;
    await openPaired(api);
    await chooseStaff(/Ana Reyes/u);
    enterPin("4821");
    expect(await screen.findByRole("heading", { name: "Ana Reyes, you need a new staff PIN" })).toBeTruthy();
    expect(screen.getByText(/Ask a manager to set a new staff PIN/u)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();

    api.ana.pin = "2468";
    fireEvent.click(screen.getByRole("button", { name: "I’ve got my new PIN" }));
    await screen.findByRole("button", { name: "Sign in" });
    enterPin("2468");
    expect(await screen.findByRole("heading", { name: "Ana Reyes is signed in" })).toBeTruthy();
  });

  it("refuses a staff member ended since the list was shown, and drops them from it", async () => {
    const api = fakeApi();
    await openPaired(api);
    await chooseStaff(/Ana Reyes/u);
    api.ana.ended = true;
    enterPin("4821");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Ana Reyes cannot sign in on this terminal. Their staff role may have ended.",
    );
    fireEvent.click(screen.getByRole("button", { name: "I’m someone else" }));
    expect(await screen.findByRole("button", { name: /Ben Cruz/u })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ana Reyes/u })).toBeNull();
  });
});

describe("a paired terminal that cannot reach its staff list", () => {
  it("says there is no connection, keeps the store and code, and loads the list on a retry", async () => {
    const api = fakeApi();
    const databases = new IDBFactory();
    // -----
    // With a terminal copy the names would come from it.
    // -----
    api.network.noCopy = true;
    const first = open(api, databases);
    await enterPairingCode(PAIRING_CODE);
    await screen.findByText("Harbour Shop");
    first.unmount();

    api.network.offline = true;
    open(api, databases);
    expect((await screen.findByRole("alert")).textContent).toBe("No connection. Check the network and try again.");
    expect(screen.getByText("Harbour Shop")).toBeTruthy();
    expect(screen.getByText("FD1")).toBeTruthy();

    api.network.offline = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: /Ana Reyes/u })).toBeTruthy();
  });
});

describe("a terminal a manager has revoked", () => {
  it("says it is no longer paired, and pairs again only when asked", async () => {
    const api = fakeApi();
    await openPaired(api);
    await screen.findByRole("button", { name: /Ana Reyes/u });
    api.revoke();
    await chooseStaff(/Ana Reyes/u);
    enterPin("4821");
    expect(await screen.findByRole("heading", { name: "This terminal is no longer paired" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pair again" }));
    expect(await screen.findByLabelText("Pairing code")).toBeTruthy();
  });

  it("does not also say that sales are still to be sent", async () => {
    const api = fakeApi();
    const databases = new IDBFactory();
    const first = open(api, databases);
    await enterPairingCode(PAIRING_CODE);
    await screen.findByRole("button", { name: /Ana Reyes/u });
    first.unmount();
    api.revoke();
    open(api, databases);
    await screen.findByRole("heading", { name: "This terminal is no longer paired" });
    // -----
    // The failed send reaches the screen after the heading does.
    // -----
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByText(/Not sent yet/u)).toBeNull();
  });
});

describe("an answer outside the contract", () => {
  it("is refused, and no device credential is stored from it", async () => {
    const api = fakeApi();
    const databases = new IDBFactory();
    const truncated = { data: { credential: "half-an-answer" }, error: null };
    const first = render(
      <TerminalMain
        send={async () => Response.json(truncated, { status: 201 })}
        databases={databases}
        locks={fakeLocks()}
      />,
    );
    await enterPairingCode(PAIRING_CODE);
    expect((await screen.findByRole("alert")).textContent).toBe("The server answered something this app cannot read");

    first.unmount();
    open(api, databases);
    expect(await screen.findByLabelText("Pairing code")).toBeTruthy();
  });
});
