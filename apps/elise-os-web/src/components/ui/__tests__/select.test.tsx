import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Dialog, DialogContent, DialogTitle } from "../dialog.tsx";
import { OptionSelect } from "../select.tsx";
import { chooseOption } from "./choose-option.ts";

afterEach(cleanup);

const OPTIONS = [
  { value: "", label: "Pick a role" },
  { value: "01900000-0000-7000-8000-000000000001", label: "Manager" },
];

const inDialog = (picked: string[]) =>
  render(
    <Dialog open>
      <DialogContent>
        <DialogTitle>Add staff</DialogTitle>
        <OptionSelect aria-label="Role" options={OPTIONS} value="" onValueChange={(value) => picked.push(value)} />
      </DialogContent>
    </Dialog>,
  );

describe("OptionSelect", () => {
  it("shows the chosen option's name, never its id", () => {
    render(
      <OptionSelect
        aria-label="Role"
        options={OPTIONS}
        value="01900000-0000-7000-8000-000000000001"
        onValueChange={() => undefined}
      />,
    );
    expect(screen.getByRole("combobox", { name: "Role" }).textContent).toBe("Manager");
  });

  it("shows nothing for a value whose option has not loaded", () => {
    render(
      <OptionSelect
        aria-label="SKU"
        options={[]}
        value="01900000-0000-7000-8000-000000000002"
        onValueChange={() => undefined}
      />,
    );
    expect(screen.getByRole("combobox", { name: "SKU" }).textContent).toBe("");
  });

  it("hands back the picked option's value", async () => {
    const picked: string[] = [];
    inDialog(picked);
    await chooseOption(screen.getByRole("combobox", { name: "Role" }), "Manager");
    expect(picked).toEqual(["01900000-0000-7000-8000-000000000001"]);
  });

  it("closes its list on Escape and leaves the dialog open", async () => {
    inDialog([]);
    fireEvent.click(screen.getByRole("combobox", { name: "Role" }));
    const list = await screen.findByRole("listbox");
    fireEvent.keyDown(list, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
