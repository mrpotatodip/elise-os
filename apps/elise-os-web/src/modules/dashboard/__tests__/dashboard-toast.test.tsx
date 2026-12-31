import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Toaster } from "#/components/ui/sonner";

import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";

afterEach(cleanup);

const pause = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function Shows() {
  const show = useDashboardToast();
  return (
    <>
      <Toaster />
      <button type="button" onClick={() => show("Price added", () => undefined)}>
        Save
      </button>
      <button type="button" onClick={() => show("Undone")}>
        Answer
      </button>
    </>
  );
}

describe("useDashboardToast", () => {
  it("keeps the message that follows an Undo", async () => {
    render(<Shows />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await pause(20);
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    await pause(500);
    expect(screen.queryByText("Undone")).not.toBeNull();
  });
});
