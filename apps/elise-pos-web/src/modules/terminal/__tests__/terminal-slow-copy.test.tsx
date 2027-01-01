import { render, screen, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";

import { terminalApi } from "../api/terminal-api.ts";
import { TerminalMain } from "../components/terminal-main.tsx";
import { fakeApi, PAIRED, PAIRING_CODE } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";
import { cleanup, press, signIn, type } from "./till.ts";

const isCopy = (input: RequestInfo | URL) => String(input) === "/api/terminal/copy";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a terminal copy on a slow connection", () => {
  it("is still taken when it arrives after 20 s", async () => {
    vi.useFakeTimers();
    // -----
    // `AbortSignal.timeout` keeps its own time, which fake timers do not move.
    // -----
    vi.spyOn(AbortSignal, "timeout").mockImplementation((after) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("Timed out", "TimeoutError")), after);
      return controller.signal;
    });
    const api = fakeApi();
    await api.send("/api/pairings", { method: "POST", body: JSON.stringify({ code: PAIRING_CODE }) });
    const slow: typeof fetch = (input, init) =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        setTimeout(() => resolve(api.send(input, init)), 20_000);
      });

    const copy = terminalApi(slow).copy(PAIRED.credential);
    await vi.advanceTimersByTimeAsync(20_000);

    await expect(copy).resolves.toMatchObject({ prices: { version: api.data.copy.prices.version } });
  });

  it("says so in the sync status when it is given up", async () => {
    const api = fakeApi();
    const send: typeof fetch = async (input, init) => {
      if (isCopy(input)) throw new DOMException("Timed out", "TimeoutError");
      return api.send(input, init);
    };
    render(<TerminalMain send={send} databases={new IDBFactory()} locks={fakeLocks()} />);
    await type("Pairing code", PAIRING_CODE);
    await press("Pair");

    expect(await screen.findByText("Offline")).toBeTruthy();
  });

  it("does not hold up selling while it is fetched", async () => {
    const api = fakeApi();
    const waiting: (() => void)[] = [];
    let slow = false;
    const send: typeof fetch = async (input, init) => {
      if (slow && isCopy(input)) await new Promise<void>((resolve) => waiting.push(resolve));
      return api.send(input, init);
    };
    render(<TerminalMain send={send} databases={new IDBFactory()} locks={fakeLocks()} />);
    await type("Pairing code", PAIRING_CODE);
    await press("Pair");
    await signIn();
    await screen.findByRole("button", { name: "Open shift" });

    slow = true;
    await type("Opening float", "0");
    await press("Open shift");
    await waitFor(() => expect(waiting).not.toHaveLength(0));
    await press("New order");
    await press("Ball 250.50");

    expect(await screen.findByText("1 × Ball")).toBeTruthy();
    slow = false;
    for (const answer of waiting) answer();
    await waitFor(() => expect(api.received.map((command) => command.type)).toContain("order.add_line"));
  });
});
