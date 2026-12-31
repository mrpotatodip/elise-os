import type { TerminalCopy } from "@repo/contracts";

import { Select } from "#/components/ui/select";

export type GolfCaddieSelectProps = {
  readonly caddies: NonNullable<TerminalCopy["golf"]>["caddies"];
  readonly value: string;
  readonly disabled?: boolean;
  readonly onChange: (caddieId: string) => void;
};

// -----
// Only an active caddie can be chosen. An ended one stays listed where a round
// already has them.
// -----
export function GolfCaddieSelect({ caddies, value, disabled, onChange }: GolfCaddieSelectProps) {
  return (
    <label className="block space-y-1">
      <span className="block text-sm font-medium">Caddie</span>
      <Select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="">Not set</option>
        {caddies
          .filter(({ id, status }) => status === "active" || id === value)
          .map(({ id, number, name }) => (
            <option key={id} value={id}>
              {number} · {name}
            </option>
          ))}
      </Select>
    </label>
  );
}
