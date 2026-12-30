import type { MinorUnits } from "@repo/core";

import type { DraftAllocation } from "./payment-rules.ts";

// -----
// `due` is what the order's charges may still add up to, or null for an order
// that takes no allocation at all.
// -----
export type OrderDue = { readonly due: MinorUnits | null; readonly holderId: string | null };
export type Credit = { readonly holderId: string | null; readonly amount: MinorUnits };

// -----
// Money already taken is never refused. What it cannot allocate becomes credit
// for the order's customer, or for the bearer.
// -----
export type SplitPayment = { readonly kept: DraftAllocation[]; readonly credits: Credit[] };

export function splitUnallocatable(
  allocations: readonly DraftAllocation[],
  orders: ReadonlyMap<string, OrderDue>,
): SplitPayment {
  const kept: DraftAllocation[] = [];
  const credits = new Map<string | null, MinorUnits>();
  for (const allocation of allocations) {
    const order = orders.get(allocation.orderId);
    const due = order?.due ?? null;
    const fits = due === null ? 0 : allocation.kind === "tip" ? allocation.amount : Math.min(allocation.amount, due);
    if (fits > 0) kept.push({ ...allocation, amount: fits });
    const over = allocation.amount - fits;
    const holderId = order?.holderId ?? null;
    if (over > 0) credits.set(holderId, (credits.get(holderId) ?? 0) + over);
  }
  return { kept, credits: [...credits].map(([holderId, amount]) => ({ holderId, amount })) };
}
