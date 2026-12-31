import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardRoles } from "../components/dashboard-roles.tsx";
import { type Answer, me, renderDashboard } from "./fake-dashboard.tsx";

afterEach(cleanup);

const ROLE = {
  id: "01900000-0000-7000-8000-000000000004",
  name: "Starter",
  permissions: ["report.view", "caddie.manage"],
};

describe("the permission roles of a tenant with a module off", () => {
  it("leaves the module's permissions out of the table, and keeps them when the role is saved", async () => {
    const writes: string[] = [];
    renderDashboard(
      <DashboardRoles />,
      new Map<string, Answer>([
        ["/api/me", me({ permissions: ["report.view", "caddie.manage"], modules: ["pos"] })],
        ["/api/permission-roles", [ROLE]],
        [`/api/permission-roles/${ROLE.id}`, ROLE],
      ]),
      writes,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.queryByText(/caddies/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(JSON.parse(writes[0] ?? "")).toEqual({ name: "Starter", permissions: ["report.view", "caddie.manage"] });
  });
});
