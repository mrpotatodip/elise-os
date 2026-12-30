import type { CustomerRule } from "../catalogue/catalogue-types.ts";

// -----
// `person` needs a customer who is a person, and `any` a customer of either
// kind. A null kind is an order with no customer.
// -----
export const meetsCustomerRule = (rule: CustomerRule, customerKind: "person" | "organisation" | null) =>
  rule === "none" || customerKind === "person" || (rule === "any" && customerKind === "organisation");

export type OfferedGroup = {
  readonly minPicks: number;
  readonly maxPicks: number;
  readonly choiceIds: readonly string[];
};

export function checkPicks(
  groups: readonly OfferedGroup[],
  choiceIds: readonly string[],
): "not_offered" | "wrong_count" | null {
  if (!choiceIds.every((choiceId) => groups.some((group) => group.choiceIds.includes(choiceId)))) return "not_offered";
  const outside = groups.some((group) => {
    const picks = choiceIds.filter((choiceId) => group.choiceIds.includes(choiceId)).length;
    return picks < group.minPicks || picks > group.maxPicks;
  });
  return outside ? "wrong_count" : null;
}
