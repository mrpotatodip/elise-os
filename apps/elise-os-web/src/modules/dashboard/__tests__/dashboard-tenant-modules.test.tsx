import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { chooseOption } from "#/components/ui/__tests__/choose-option";

import { DashboardMain } from "../components/dashboard-main.tsx";
import { DashboardTenantModules } from "../components/dashboard-tenant-modules.tsx";
import { type Answer, fakeSend, me, renderDashboard, withRouter } from "./fake-dashboard.tsx";

afterEach(cleanup);

const HARBOUR = "01900000-0000-7000-8000-000000000009";
const TENANTS = [{ id: HARBOUR, name: "Harbour", modules: ["pos"], roles: ["Cashier", "Manager"] }];
const SWITCH_GOLF = `/api/platform/tenants/${HARBOUR}/modules/golf`;

const answers = (switched: Answer | Response) =>
  new Map<string, Answer | Response>([
    ["/api/me", me({ superuser: true })],
    ["/api/platform/tenants", TENANTS],
    [SWITCH_GOLF, switched],
  ]);

const askTo = async (name: string) => {
  fireEvent.click(await screen.findByRole("button", { name }));
  return within(await screen.findByRole("dialog"));
};

describe("the Modules screen", () => {
  it("switches a module on once the tenant and module are confirmed and a role is picked", async () => {
    const writes: string[] = [];
    renderDashboard(<DashboardTenantModules />, answers({ ok: true }), writes);
    const dialog = await askTo("Switch golf on for Harbour");
    expect(dialog.getByRole("heading", { name: "Switch golf on for Harbour?" })).toBeTruthy();
    expect(writes).toEqual([]);

    fireEvent.click(dialog.getByRole("button", { name: "Switch on" }));
    expect(await dialog.findByText("Pick the role that receives the permissions")).toBeTruthy();
    expect(writes).toEqual([]);

    await chooseOption(dialog.getByRole("combobox"), "Manager");
    fireEvent.click(dialog.getByRole("button", { name: "Switch on" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes.map((body) => JSON.parse(body))).toEqual([{ on: true, role: "Manager" }]);
  });

  it("switches a module off with no role, once confirmed", async () => {
    const writes: string[] = [];
    const tenants = [{ id: HARBOUR, name: "Harbour", modules: ["pos", "golf"], roles: ["Manager"] }];
    renderDashboard(
      <DashboardTenantModules />,
      new Map([...answers({ ok: true }), ["/api/platform/tenants", tenants]]),
      writes,
    );
    const dialog = await askTo("Switch golf off for Harbour");
    expect(dialog.queryByRole("combobox")).toBeNull();

    fireEvent.click(dialog.getByRole("button", { name: "Switch off" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes.map((body) => JSON.parse(body))).toEqual([{ on: false }]);
  });

  it("shows a refusal in the API's words and stays open", async () => {
    const message = "Cannot switch golf on: golf needs pos, which is not listed";
    const refusal = Response.json({ data: null, error: { code: "SWITCH_REFUSED", message } }, { status: 409 });
    renderDashboard(<DashboardTenantModules />, answers(refusal));
    const dialog = await askTo("Switch golf on for Harbour");
    await chooseOption(dialog.getByRole("combobox"), "Manager");
    fireEvent.click(dialog.getByRole("button", { name: "Switch on" }));
    expect(await dialog.findByText(message)).toBeTruthy();
  });
});

const openModulesAs = (superuser: boolean) => {
  const send = fakeSend(
    new Map<string, Answer>([
      ["/api/me", me({ superuser })],
      ["/api/stores", []],
    ]),
  );
  return withRouter(
    <DashboardMain send={send} wired={{}}>
      <p>The screen</p>
    </DashboardMain>,
    "/dashboard/modules",
  );
};

describe("who is shown the Modules screen", () => {
  it("has its menu item and its address for a superuser", async () => {
    openModulesAs(true);
    expect(await screen.findByRole("link", { name: "Modules" })).toBeTruthy();
    expect(screen.getByText("The screen")).toBeTruthy();
  });

  it("has no menu item for anyone else, and its address says the page is not found", async () => {
    openModulesAs(false);
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Modules" })).toBeNull();
    expect(screen.queryByText("The screen")).toBeNull();
  });
});
