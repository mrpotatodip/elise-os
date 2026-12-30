import type { MinorUnits } from "@repo/core";

export type AllocationKind = "charge" | "tip";

export type DraftAllocation = {
  readonly orderId: string;
  readonly kind: AllocationKind;
  readonly amount: MinorUnits;
};

export type TenderRules = {
  readonly needsReference: boolean;
  readonly givesChange: boolean;
  readonly takesTips: boolean;
};

export type SaleDraft = {
  readonly tender: TenderRules;
  readonly amount: MinorUnits;
  readonly tendered: MinorUnits | null;
  readonly reference: string | null;
  readonly allocations: readonly DraftAllocation[];
};

export type SaleRefusal =
  | "unbalanced"
  | "allocation_repeated"
  | "reference_required"
  | "tips_not_taken"
  | "tendered_short"
  | "no_change_given";

export type SaleCheck =
  | { readonly refusal: null; readonly tendered: MinorUnits; readonly change: MinorUnits }
  | { readonly refusal: SaleRefusal };

const refusalOf = ({ tender, amount, tendered, reference, allocations }: SaleDraft): SaleRefusal | null => {
  const allocated = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
  if (allocated !== amount) return "unbalanced";
  const targets = new Set(allocations.map((allocation) => `${allocation.kind} ${allocation.orderId}`));
  if (targets.size !== allocations.length) return "allocation_repeated";
  if (tender.needsReference && reference === null) return "reference_required";
  if (!tender.takesTips && allocations.some((allocation) => allocation.kind === "tip")) return "tips_not_taken";
  if (tendered !== null && tendered < amount) return "tendered_short";
  if (!tender.givesChange && tendered !== null && tendered !== amount) return "no_change_given";
  return null;
};

// -----
// A sale's amount is what the business keeps: exactly its allocations. What the
// customer handed over beyond that is change, and with none named, they handed
// over the amount.
// -----
export function checkSale(sale: SaleDraft): SaleCheck {
  const refusal = refusalOf(sale);
  if (refusal !== null) return { refusal };
  const tendered = sale.tendered ?? sale.amount;
  return { refusal: null, tendered, change: tendered - sale.amount };
}

// -----
// Only charges count toward the total; a tip is outside it.
// -----
export function settleOrder(total: MinorUnits, paidBefore: MinorUnits, charges: MinorUnits): "open" | "paid" | "over" {
  const paid = paidBefore + charges;
  if (paid > total) return "over";
  return charges > 0 && paid === total ? "paid" : "open";
}
