import { CreateCaddieBodySchema, type Caddie, UpdateCaddieBodySchema } from "@repo/contracts";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardProvider } from "#/modules/dashboard";

import { GolfCaddies } from "../components/golf-caddies.tsx";

afterEach(cleanup);

const fakeCaddies = () => {
  const data: Caddie[] = [];
  const send: typeof fetch = async (input, init) => {
    const path = String(input);
    const sent = String(init?.body);
    if (init?.method === "POST") {
      const body = CreateCaddieBodySchema.parse(JSON.parse(sent));
      if (data.some((each) => each.number === body.number)) {
        const error = { code: "CADDIE_NUMBER_TAKEN", message: "Another caddie has this number" };
        return Response.json({ data: null, error }, { status: 409 });
      }
      const caddie = { id: crypto.randomUUID(), status: "active" as const, ...body };
      data.push(caddie);
      return Response.json({ data: caddie, error: null }, { status: 201 });
    }
    if (init?.method === "PATCH") {
      const change = UpdateCaddieBodySchema.parse(JSON.parse(sent));
      const caddie = data.find((each) => path.endsWith(`/golf/caddies/${each.id}`));
      Object.assign(caddie ?? {}, change);
      return Response.json({ data: caddie, error: null });
    }
    return Response.json({ data, error: null });
  };
  return { data, send };
};

const open = (send: typeof fetch) =>
  render(
    <DashboardProvider send={send}>
      <GolfCaddies send={send} />
    </DashboardProvider>,
  );

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const add = async (number: string, name: string) => {
  fireEvent.click(await screen.findByRole("button", { name: "Add caddie" }));
  type("Caddie number", number);
  type("Name", name);
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add caddie" }));
};

const rowOf = async (name: string) => (await screen.findByRole("cell", { name })).closest("tr") ?? document.body;

describe("the caddie list in the dashboard", () => {
  it("adds a caddie, changes them and ends them", async () => {
    const { data, send } = fakeCaddies();
    open(send);
    await add(" 7 ", " Cai Santos ");
    await rowOf("Cai Santos");
    expect(data).toMatchObject([{ number: "7", name: "Cai Santos", status: "active" }]);

    fireEvent.click(within(await rowOf("Cai Santos")).getByRole("button", { name: "Cai Santos" }));
    type("Caddie number", "A-7");
    type("Name", "Cai D. Santos");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await rowOf("Cai D. Santos");
    expect(data).toMatchObject([{ number: "A-7", name: "Cai D. Santos" }]);

    fireEvent.click(screen.getByRole("button", { name: "Actions for Cai D. Santos" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "End" }));
    const confirm = await screen.findByRole("dialog", { name: "End Cai D. Santos?" });
    expect(data[0]?.status).toBe("active");
    fireEvent.click(within(confirm).getByRole("button", { name: "End caddie" }));
    await screen.findByRole("cell", { name: "Ended" });
    expect(data[0]?.status).toBe("ended");
    fireEvent.click(screen.getByRole("button", { name: "Actions for Cai D. Santos" }));
    await screen.findByRole("menuitem", { name: "Edit" });
    expect(screen.queryByRole("menuitem", { name: "End" })).toBeNull();
  });

  it("says why a number another caddie has is refused", async () => {
    const { send } = fakeCaddies();
    open(send);
    await add("7", "Dee");
    await rowOf("Dee");
    await add("7", "Eli");
    expect(await screen.findByText("Another caddie has this number")).toBeTruthy();
  });
});
