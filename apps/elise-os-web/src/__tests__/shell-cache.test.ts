import { describe, expect, it } from "vitest";

import { answerFromShell } from "#/service-worker/shell-cache";

const ORIGIN = "https://terminal.test";

const asked = (path: string, mode: RequestMode = "cors", method = "GET") => ({
  url: `${ORIGIN}${path}`,
  mode,
  method,
});

const holding = (entries: Record<string, string>) => ({
  match: async (key: string) => (key in entries ? new Response(entries[key]) : undefined),
});

const online = async () => new Response("from the network");

const offline = async (): Promise<Response> => {
  throw new TypeError("Failed to fetch");
};

const shell = holding({ "/": "the app shell", "/assets/app-1.js": "the app script" });

describe("the service worker", () => {
  it("opens the app from the cached shell when there is no connection", async () => {
    const answer = await answerFromShell(asked("/", "navigate"), ORIGIN, shell, offline);
    expect(await answer?.text()).toBe("the app shell");
  });

  it("takes a page from the network while there is one", async () => {
    const answer = await answerFromShell(asked("/", "navigate"), ORIGIN, shell, online);
    expect(await answer?.text()).toBe("from the network");
  });

  it("serves a cached file without the network", async () => {
    const answer = await answerFromShell(asked("/assets/app-1.js"), ORIGIN, shell, offline);
    expect(await answer?.text()).toBe("the app script");
  });

  it.each([
    asked("/api/terminal/staff"),
    asked("/api/terminal/session", "cors", "POST"),
    asked("/api/terminal/staff", "navigate"),
  ])("leaves $method $url ($mode) to the network, so no API answer comes from a cache", (request) => {
    expect(answerFromShell(request, ORIGIN, holding({ "/api/terminal/staff": "stale" }), online)).toBeNull();
  });

  it.each([asked("/dashboard", "navigate"), asked("/dashboard/staff", "navigate"), asked("/dashboard/staff")])(
    "leaves the dashboard's $url ($mode) to the network, online or not",
    (request) => {
      expect(answerFromShell(request, ORIGIN, holding({ "/": "the app shell" }), offline)).toBeNull();
    },
  );
});
