import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DashboardGuidePage } from "../components/dashboard-guide.tsx";
import { DashboardHelp } from "../components/dashboard-help.tsx";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

const answers = (modules: string[]) => new Map<string, Answer>([["/api/me", me({ modules })]]);

afterEach(cleanup);

describe("help", () => {
  it("lists the guides for cashiers and managers", async () => {
    renderDashboard(<DashboardHelp />, answers(["pos"]));

    const sign = await screen.findByRole("link", { name: "Sign in with your staff PIN" });

    expect(sign.getAttribute("href")).toBe("/dashboard/help/sign-in");
    expect(screen.getByRole("region", { name: "For cashiers" }).contains(sign)).toBe(true);
    const groups = screen.getByRole("link", { name: "Set up customer groups and group prices" });
    expect(screen.getByRole("region", { name: "For managers" }).contains(groups)).toBe(true);
  });

  it("hides the POS guides when the POS is off", async () => {
    renderDashboard(<DashboardHelp />, answers([]));

    expect(await screen.findByRole("link", { name: "Set your store’s holidays" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Sign in with your staff PIN" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Print cashier guides" })).toBeNull();
  });

  it("opens a guide with who can do it and its steps", async () => {
    renderDashboard(<DashboardGuidePage slug="sign-in" />, answers(["pos"]));

    expect(await screen.findByRole("heading", { level: 1, name: "Sign in with your staff PIN" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Who can do it" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Steps" })).toBeTruthy();
    expect(screen.getByText("Tap “Sign in”.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "If something goes wrong" })).toBeTruthy();
  });

  it("shows what the till cannot do as a list with no problems part", async () => {
    renderDashboard(<DashboardGuidePage slug="not-yet" />, answers(["pos"]));

    expect(await screen.findByRole("heading", { name: "Not yet" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Steps" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "If something goes wrong" })).toBeNull();
  });

  it("prints every cashier guide and no manager guide", async () => {
    const print = vi.fn<() => void>();
    vi.stubGlobal("print", print);
    renderDashboard(<DashboardHelp />, answers(["pos"]));

    fireEvent.click(await screen.findByRole("button", { name: "Print cashier guides" }));

    expect(print).toHaveBeenCalledOnce();
    const printed = screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent);
    expect(printed).toContain("Close your shift");
    expect(printed).not.toContain("Set up customer groups and group prices");
    vi.unstubAllGlobals();
  });

  it.each([
    ["sign-in", 1],
    ["customer-groups", 0],
  ])("offers to print %s only when it is for cashiers", async (slug, buttons) => {
    renderDashboard(<DashboardGuidePage slug={slug} />, answers(["pos"]));

    await screen.findByRole("heading", { level: 1 });

    expect(screen.queryAllByRole("button", { name: "Print" })).toHaveLength(buttons);
  });

  it("does not open a POS guide when the POS is off", async () => {
    renderDashboard(<DashboardGuidePage slug="sign-in" />, answers([]));

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeTruthy();
  });
});
