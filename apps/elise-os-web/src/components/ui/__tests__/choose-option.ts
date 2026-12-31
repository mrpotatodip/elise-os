import { fireEvent, screen } from "@testing-library/react";

export async function chooseOption(trigger: HTMLElement, name: string) {
  fireEvent.click(trigger);
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);
}
