import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, connection, enterPin, press, signIn, type } from "./till.ts";

// -----
// Only the date is faked, so the test says what time it is and the screen's own
// timers still run.
// -----
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-15T01:00:00.000Z"));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const minutes = (count: number) => {
  vi.setSystemTime(Date.now() + count * 60_000);
};

// -----
// What a browser does when a tablet that slept is woken.
// -----
const wake = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));

const sleepFor = (count: number) => {
  minutes(count);
  wake();
};

const open = async (api = fakeApi()) => {
  render(<TerminalMain send={api.send} databases={new IDBFactory()} locks={fakeLocks()} />);
  await type("Pairing code", PAIRING_CODE);
  await press("Pair");
  await signIn();
  await screen.findByRole("button", { name: "Open shift" });
  return api;
};

const keypad = () => screen.findByRole("heading", { name: "Still there, Ana Reyes?" });

const noKeypad = () => expect(screen.queryByRole("heading", { name: "Still there, Ana Reyes?" })).toBeNull();

const openShiftButton = () => screen.queryByRole("button", { name: "Open shift" });

describe("five minutes with no touch or key press", () => {
  it("covers the screen with the staff PIN keypad, with nothing under it to see or press", async () => {
    await open();
    sleepFor(5);
    expect(await keypad()).toBeTruthy();
    expect(openShiftButton()).toBeNull();
    expect(screen.queryByRole("heading", { name: "Ana Reyes is signed in" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Opening float" })).toBeNull();
  });

  it("does so on an awake terminal too", async () => {
    await open();
    minutes(5);
    expect(await screen.findByRole("heading", { name: /^Still there/u }, { timeout: 3000 })).toBeTruthy();
  }, 10_000);

  it.each([
    ["touch", () => fireEvent.pointerDown(window)],
    ["key press", () => fireEvent.keyDown(window, { key: "a" })],
  ])("starts again at a %s", async (_, touch) => {
    await open();
    minutes(4);
    touch();
    sleepFor(4);
    noKeypad();
    sleepFor(1);
    expect(await keypad()).toBeTruthy();
  });

  it("is not restarted by the touch that comes after it", async () => {
    await open();
    minutes(5);
    fireEvent.pointerDown(window);
    expect(await keypad()).toBeTruthy();
  });
});

// -----
// The first digit of a try clears what was said about the last one.
// -----
const wrongTry = async () => {
  fireEvent.click(screen.getByRole("button", { name: "1" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  enterPin("111");
};

describe("the keypad of an idle terminal", () => {
  it("returns to the same screen with the right staff PIN, a half-filled form included", async () => {
    await open();
    await type("Opening float", "500");
    await press("Open shift");
    await press("Order for customer");
    await type("External ID", "T12");
    sleepFor(5);
    await keypad();
    expect(screen.queryByRole("textbox", { name: "External ID" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    enterPin("4821");
    const field = await screen.findByRole<HTMLInputElement>("textbox", { name: "External ID" });
    expect(field.value).toBe("T12");
    expect(screen.getByRole("dialog")).toBeTruthy();
    noKeypad();
  });

  it("works with no connection and counts a wrong staff PIN toward the five-try lock", async () => {
    const api = await open();
    connection(api.network, true);
    sleepFor(5);
    await keypad();
    for (let tried = 0; tried < 4; tried += 1) {
      await wrongTry();
      expect((await screen.findByRole("alert")).textContent).toBe("That staff PIN is wrong");
    }
    await wrongTry();
    expect(await screen.findByRole("heading", { name: "Ana Reyes is locked" })).toBeTruthy();
    expect(openShiftButton()).toBeNull();
  });

  it("signs the first person out to the staff list, where someone else signs in", async () => {
    await open();
    sleepFor(5);
    await keypad();
    await press("I’m someone else");
    expect(await screen.findByRole("heading", { name: "Hi there, who’s signing in?" })).toBeTruthy();
    await signIn(/Ben Cruz/u, "135790");
    expect(await screen.findByRole("heading", { name: "Ben Cruz is signed in" })).toBeTruthy();
    await waitFor(noKeypad);
  });
});
