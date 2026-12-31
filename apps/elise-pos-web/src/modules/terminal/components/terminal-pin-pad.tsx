import { StaffPinSchema } from "@repo/contracts";
import { useState } from "react";

import { Button } from "#/components/ui/button";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const LONGEST_PIN = 6;

export type TerminalPinPadProps = {
  readonly action?: string;
  readonly pending: boolean;
  // -----
  // A digit was typed, so what was said about the last PIN no longer holds.
  // -----
  readonly onEdit: () => void;
  readonly onSubmit: (pin: string) => void;
};

export function TerminalPinPad({ action = "Sign in", pending, onEdit, onSubmit }: TerminalPinPadProps) {
  const [pin, setPin] = useState("");
  const press = (digit: string) => {
    onEdit();
    setPin((typed) => `${typed}${digit}`.slice(0, LONGEST_PIN));
  };
  const key = (digit: string) => (
    <Button key={digit} variant="secondary" size="key" onClick={() => press(digit)}>
      {digit}
    </Button>
  );
  return (
    <div className="mx-auto w-full max-w-xs space-y-4">
      <p
        aria-label={`${pin.length} ${pin.length === 1 ? "digit" : "digits"} typed`}
        role="status"
        className="flex h-8 items-center justify-center gap-3"
      >
        {Array.from(pin, (_, index) => (
          <span key={index} className="size-4 rounded-full bg-foreground" />
        ))}
      </p>
      <div className="grid grid-cols-3 gap-3">
        {DIGITS.map(key)}
        <Button variant="ghost" size="key" aria-label="Delete last digit" onClick={() => setPin(pin.slice(0, -1))}>
          ⌫
        </Button>
        {key("0")}
      </div>
      <Button
        className="w-full"
        disabled={pending || !StaffPinSchema.safeParse(pin).success}
        onClick={() => {
          onSubmit(pin);
          setPin("");
        }}
      >
        {action}
      </Button>
    </div>
  );
}
