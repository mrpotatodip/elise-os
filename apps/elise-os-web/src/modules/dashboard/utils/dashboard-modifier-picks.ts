import type { ModifierGroup } from "@repo/contracts";

export const modifierPicks = ({ required, minPicks, maxPicks }: ModifierGroup) =>
  `${required ? "Required" : "Optional"}, ${minPicks === maxPicks ? minPicks : `${minPicks} to ${maxPicks}`}`;
