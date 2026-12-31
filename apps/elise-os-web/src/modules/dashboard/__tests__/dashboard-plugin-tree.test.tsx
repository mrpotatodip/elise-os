// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DashboardPluginTree } from "../components/dashboard-plugin-tree.tsx";

const tree = () => (
  <DashboardPluginTree title="Golf" rowClassName="" items={[{ key: "caddies", node: <a href="#c">Caddies</a> }]} />
);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("a plugin's tree in the sidebar", () => {
  it("opens at first, closes on its row and stays closed", () => {
    render(tree());
    expect(screen.queryByText("Caddies")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Golf" }));
    expect(screen.getByRole("button", { name: "Golf" }).getAttribute("aria-expanded")).toBe("false");

    cleanup();
    render(tree());
    expect(screen.queryByText("Caddies")).toBeNull();
  });
});
