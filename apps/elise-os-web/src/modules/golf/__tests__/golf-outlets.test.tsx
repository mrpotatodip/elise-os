import { CreateOutletBodySchema, SetTerminalOutletBodySchema, type StoreOutlets } from "@repo/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { chooseOption } from "#/components/ui/__tests__/choose-option";
import { DashboardStoreContext } from "#/modules/dashboard";

import { GolfOutlets } from "../components/golf-outlets.tsx";

afterEach(cleanup);

const STORE = { id: "01890000-0000-7000-8000-000000000001", name: "Main", timezone: "Asia/Manila" };
const TERMINAL = "01890000-0000-7000-8000-000000000002";

const fakeOutlets = () => {
  const data: StoreOutlets = { outlets: [], terminals: [{ id: TERMINAL, code: "TH1", outletId: null }] };
  const send: typeof fetch = async (input, init) => {
    const { pathname } = new URL(String(input), "http://web.localhost");
    const sent = String(init?.body);
    if (init?.method === "POST") {
      const { id, name } = CreateOutletBodySchema.parse(JSON.parse(sent));
      data.outlets.push({ id, name });
      return Response.json({ data: { id, name }, error: null }, { status: 201 });
    }
    if (init?.method === "PUT") {
      const { outletId } = SetTerminalOutletBodySchema.parse(JSON.parse(sent));
      const terminalId = pathname.split("/").at(-1);
      data.terminals = data.terminals.map((each) => (each.id === terminalId ? { ...each, outletId } : each));
      return Response.json({ data: { terminalId, outletId }, error: null });
    }
    return Response.json({ data, error: null });
  };
  return { data, send };
};

const open = (send: typeof fetch) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DashboardStoreContext value={STORE}>
        <GolfOutlets send={send} />
      </DashboardStoreContext>
    </QueryClientProvider>,
  );

describe("outlet setup in the dashboard", () => {
  it("adds an outlet to the store and puts a terminal in it", async () => {
    const { data, send } = fakeOutlets();
    open(send);
    fireEvent.click(await screen.findByRole("button", { name: "Add outlet" }));
    fireEvent.change(screen.getByLabelText("Outlet name"), { target: { value: " Tee house " } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add outlet" }));
    await screen.findByRole("cell", { name: "Tee house" });
    const [outlet] = data.outlets;
    expect(outlet?.name).toBe("Tee house");

    await chooseOption(screen.getByRole("combobox", { name: "Outlet of TH1" }), "Tee house");
    await waitFor(() => expect(data.terminals[0]?.outletId).toBe(outlet?.id));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Outlet of TH1" }).textContent).toBe("Tee house"));
  });
});
