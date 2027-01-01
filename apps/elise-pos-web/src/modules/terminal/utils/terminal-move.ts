import type { TillAction } from "./terminal-actions.ts";
import type { LineRow } from "./terminal-lines.ts";

type Move = { readonly orderId: string; readonly toOrderId: string; readonly newId: () => string };

// -----
// The actions that move `take` units of a row, newest sale first. A bundle's
// sale goes whole; a line holding more units than are wanted is split first.
// -----
export const moveUnits = (row: LineRow, take: number, { orderId, toOrderId, newId }: Move): TillAction[] => {
  const moveOf = (lineId: string): TillAction => ({ type: "line.move", orderId, lineId, toOrderId });
  const actions: TillAction[] = [];
  let left = take;
  for (const sale of row.sales.toReversed()) {
    if (left <= 0) break;
    const [first] = sale;
    if (first === undefined) continue;
    if (row.bundleSkuId !== null) {
      actions.push(...sale.map((line) => moveOf(line.id)));
      left -= 1;
    } else if (first.quantity <= left) {
      actions.push(moveOf(first.id));
      left -= Math.max(first.quantity, 1);
    } else {
      const newLineId = newId();
      actions.push({ type: "line.split", orderId, lineId: first.id, newLineId, part: { quantity: left } });
      actions.push(moveOf(newLineId));
      left = 0;
    }
  }
  return actions;
};

// -----
// A share of one line by amount, moved or left on its order.
// -----
export const shareAmount = (
  { orderId, lineId, newLineId }: { orderId: string; lineId: string; newLineId: string },
  amount: number,
  toOrderId: string | null,
): TillAction[] => {
  const taken: TillAction = { type: "line.split", orderId, lineId, newLineId, part: { amount } };
  return toOrderId === null ? [taken] : [taken, { type: "line.move", orderId, lineId: newLineId, toOrderId }];
};
