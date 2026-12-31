import { StaffPinSchema } from "@repo/contracts";
import { Delete } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { cn } from "#/lib/cn";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const SHORTEST_PIN = 4;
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
    <Button
      key={digit}
      variant="outline"
      size="key"
      className="size-20 rounded-full border-transparent shadow-card"
      onClick={() => press(digit)}
    >
      {digit}
    </Button>
  );
  return (
    <div className="mx-auto w-full max-w-72 space-y-6">
      <p
        aria-label={`${pin.length} ${pin.length === 1 ? "digit" : "digits"} typed`}
        role="status"
        className="flex h-8 items-center justify-center gap-3"
      >
        {Array.from({ length: Math.max(SHORTEST_PIN, pin.length) }, (_, index) => (
          <span
            key={index}
            className={cn(
              "size-3.5 rounded-full border border-input",
              index < pin.length && "border-foreground bg-foreground",
            )}
          />
        ))}
      </p>
      <div className="grid grid-cols-3 justify-items-center gap-5">
        {DIGITS.map(key)}
        <span aria-hidden />
        {key("0")}
        <Button
          variant="ghost"
          size="key"
          className="size-20 rounded-full"
          aria-label="Delete last digit"
          onClick={() => setPin(pin.slice(0, -1))}
        >
          <Delete aria-hidden className="size-6" />
        </Button>
      </div>
      <Button
        size="compact"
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
