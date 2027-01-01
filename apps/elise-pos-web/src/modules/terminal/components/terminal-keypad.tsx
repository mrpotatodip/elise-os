import { Delete } from "lucide-react";

import { Button } from "#/components/ui/button";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"];

export type TerminalKeypadProps = {
  readonly onKey: (key: string) => void;
  readonly onDelete: () => void;
  readonly className?: string;
};

// -----
// The keys of an amount, so that the device's keyboard never covers the sheet.
// -----
export function TerminalKeypad({ onKey, onDelete, className }: TerminalKeypadProps) {
  return (
    <div role="group" aria-label="Keypad" className={className}>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <Button
            key={key}
            variant="outline"
            className="min-h-14 text-2xl tabular-nums"
            aria-label={key === "." ? "Decimal point" : undefined}
            onClick={() => onKey(key)}
          >
            {key}
          </Button>
        ))}
        <Button variant="ghost" className="min-h-14" aria-label="Delete last digit" onClick={onDelete}>
          <Delete aria-hidden className="size-6" />
        </Button>
      </div>
    </div>
  );
}
