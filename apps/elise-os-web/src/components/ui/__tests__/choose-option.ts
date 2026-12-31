import { fireEvent, screen } from "@testing-library/react";

// -----
// Picks from a dropdown as a person does: open it, then click the option by the
// name it shows.
// -----
export async function chooseOption(trigger: HTMLElement, name: string) {
  fireEvent.click(trigger);
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
}
