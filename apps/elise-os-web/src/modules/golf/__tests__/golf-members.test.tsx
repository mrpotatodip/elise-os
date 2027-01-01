import { CreateMembershipBodySchema, type Membership } from "@repo/contracts";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardProvider } from "#/modules/dashboard";

import { GolfMembers } from "../components/golf-members.tsx";

afterEach(cleanup);

const ANA = "01900000-0000-7000-8000-0000000000a1";

const fakeMembers = () => {
  const data: Membership[] = [];
  const send: typeof fetch = async (input, init) => {
    const path = String(input);
    if (path.includes("/parties?")) {
      const items = [
        { id: ANA, kind: "person", name: "Ana Cruz" },
        { id: "01900000-0000-7000-8000-0000000000a2", kind: "organisation", name: "Ana Holdings" },
      ];
      return Response.json({ data: { items, total: items.length }, error: null });
    }
    if (path.endsWith("/end")) {
      const member = data.find((each) => path.includes(each.id));
      Object.assign(member ?? {}, { status: "ended" });
      return Response.json({ data: member, error: null });
    }
    if (init?.method === "POST") {
      const body = CreateMembershipBodySchema.parse(JSON.parse(String(init.body)));
      if (data.some((each) => each.number.toLowerCase() === body.number.toLowerCase())) {
        const error = { code: "MEMBER_NUMBER_TAKEN", message: "M-1042 belongs to Ana Cruz" };
        return Response.json({ data: null, error }, { status: 409 });
      }
      const member = { id: crypto.randomUUID(), name: "Ana Cruz", status: "active" as const, ...body };
      data.push(member);
      return Response.json({ data: member, error: null }, { status: 201 });
    }
    return Response.json({ data, error: null });
  };
  return { data, send };
};

const open = (send: typeof fetch) =>
  render(
    <DashboardProvider send={send}>
      <GolfMembers send={send} />
    </DashboardProvider>,
  );

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const add = async (number: string) => {
  fireEvent.click(await screen.findByRole("button", { name: "Add member" }));
  type("Customer", "Ana");
  fireEvent.click(await screen.findByRole("button", { name: "Ana Cruz" }));
  expect(screen.queryByRole("button", { name: "Ana Holdings" })).toBeNull();
  type("Member number", number);
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add member" }));
};

describe("the member list in the dashboard", () => {
  it("adds a member, finds them by number and ends the membership", async () => {
    const { data, send } = fakeMembers();
    open(send);
    await add(" M-1042 ");
    await screen.findByRole("cell", { name: "Ana Cruz" });
    expect(data).toMatchObject([{ partyId: ANA, number: "M-1042" }]);

    type("Search members", "2000");
    await screen.findByText("No member matches.");
    type("Search members", "m-10");
    await screen.findByRole("cell", { name: "Ana Cruz" });

    fireEvent.click(screen.getByRole("button", { name: "Actions for Ana Cruz" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "End membership" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "End membership" }));
    await screen.findByRole("cell", { name: "Ended" });
    expect(screen.queryByRole("button", { name: "Actions for Ana Cruz" })).toBeNull();
  });

  it("says who holds a number that is taken", async () => {
    const { send } = fakeMembers();
    open(send);
    await add("M-1042");
    await screen.findByRole("cell", { name: "Ana Cruz" });
    await add("m-1042");
    expect((await screen.findByRole("alert")).textContent).toContain("M-1042 belongs to Ana Cruz");
  });
});
