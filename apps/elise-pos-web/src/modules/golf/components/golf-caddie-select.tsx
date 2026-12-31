import type { TerminalCopy } from "@repo/contracts";

import { useId } from "react";

import { Label } from "#/components/ui/label";
import { OptionSelect } from "#/components/ui/select";

export type GolfCaddieSelectProps = {
  readonly caddies: NonNullable<TerminalCopy["golf"]>["caddies"];
  readonly value: string;
  readonly disabled?: boolean;
  // -----
  // False once a round has its caddie: they can be changed but not taken off.
  // -----
  readonly clearable?: boolean;
  readonly onChange: (caddieId: string) => void;
};

// -----
// Only an active caddie can be chosen. An ended one stays listed where a round
// already has them.
// -----
export function GolfCaddieSelect({ caddies, value, disabled, clearable = true, onChange }: GolfCaddieSelectProps) {
  const fieldId = useId();
  const offered = caddies.filter(({ id, status }) => status === "active" || id === value);
  return (
    <div className="space-y-1">
      <Label htmlFor={fieldId}>Caddie</Label>
      <OptionSelect
        id={fieldId}
        options={[
          ...(clearable ? [{ value: "", label: "Not set" }] : []),
          ...offered.map(({ id, number, name }) => ({ value: id, label: `${number} · ${name}` })),
        ]}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
      />
    </div>
  );
}
