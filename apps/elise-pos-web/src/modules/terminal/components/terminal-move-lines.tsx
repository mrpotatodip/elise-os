import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { TouchDialog } from "#/components/ui/touch-dialog";
import type { TillOrder } from "#/modules/shared";

import { newId, type TillAction } from "../utils/terminal-actions.ts";
import type { LineRow } from "../utils/terminal-lines.ts";
import { formatAmount, parseAmount } from "../utils/terminal-money.ts";
import { moveUnits, shareAmount } from "../utils/terminal-move.ts";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalMoveLinesProps = {
  readonly order: TillOrder;
  readonly rows: readonly LineRow[];
  // -----
  // The open orders a line can move to.
  // -----
  readonly targets: readonly TillOrder[];
  readonly nameOf: (row: LineRow) => string;
  readonly titleOf: (order: TillOrder) => string;
  readonly pending: boolean;
  readonly problem: ReactNode;
  readonly onRun: (actions: readonly TillAction[]) => void;
  readonly onEdit: () => void;
  readonly onClose: () => void;
};

const ROW = "h-auto min-h-14 w-full justify-between gap-3 px-4 py-2 text-left";

export function TerminalMoveLines(props: TerminalMoveLinesProps) {
  const { order, rows, targets, nameOf, titleOf, pending, problem, onRun, onEdit, onClose } = props;
  const [chosen, setChosen] = useState<string | null>(null);
  const [take, setTake] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const row = rows.find((each) => each.key === chosen);
  if (row === undefined) {
    return (
      <TouchDialog title="Split or move" onClose={onClose}>
        <ul className="space-y-2">
          {rows.map((each) => (
            <li key={each.key}>
              <Button variant="outline" className={ROW} onClick={() => setChosen(each.key)}>
                <span className="min-w-0 flex-1 break-words">{nameOf(each)}</span>
                <span className="tabular-nums">{formatAmount(each.net)}</span>
              </Button>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="w-full" onClick={onClose}>
          Cancel
        </Button>
      </TouchDialog>
    );
  }
  const [line] = row.last;
  // -----
  // A bundle is shared by its units only, and a share by amount moves whole.
  // -----
  const shareable = row.bundleSkuId === null && line !== undefined;
  const units = take ?? row.count;
  const amount = typed.trim() === "" ? null : parseAmount(typed);
  const sharing = typed.trim() !== "";
  const wrong = sharing && (amount === null || amount <= 0 || amount >= (line?.net ?? 0));
  const run = (toOrderId: string | null) => {
    if (sharing) {
      if (line === undefined || amount === null) return;
      onRun(shareAmount({ orderId: order.id, lineId: line.id, newLineId: newId() }, amount, toOrderId));
      return;
    }
    if (toOrderId === null) return;
    onRun(moveUnits(row, Math.max(units, 1), { orderId: order.id, toOrderId, newId }));
  };
  return (
    <TouchDialog title={nameOf(row)} onClose={onClose}>
      {row.count > 1 && !sharing ? (
        <div role="group" aria-label="How many" className="flex flex-wrap gap-2">
          {Array.from({ length: row.count }, (_, index) => index + 1).map((count) => (
            <Button
              key={count}
              variant="outline"
              className="min-w-14 tabular-nums aria-pressed:border-primary dark:aria-pressed:bg-secondary"
              aria-pressed={count === units}
              onClick={() => setTake(count)}
            >
              {count}
            </Button>
          ))}
        </div>
      ) : null}
      {shareable ? (
        <TerminalTextField
          title={row.count > 1 ? "Or a share of one, by amount" : "Or a share, by amount"}
          inputMode="decimal"
          value={typed}
          message={wrong ? `Enter less than ${formatAmount(line.net)}` : undefined}
          onBlur={() => undefined}
          onChange={(value) => {
            onEdit();
            setTyped(value);
          }}
        />
      ) : null}
      <div className="space-y-2">
        {targets.length === 0 ? (
          <p className="text-sm text-muted-foreground">Open another order to move items to it.</p>
        ) : (
          targets.map((target) => (
            <Button
              key={target.id}
              variant="outline"
              className={ROW}
              disabled={pending || wrong}
              onClick={() => run(target.id)}
            >
              <span className="min-w-0 flex-1 truncate">Move to {titleOf(target)}</span>
              {titleOf(target) === target.number ? null : (
                <span className="text-sm text-muted-foreground tabular-nums">{target.number}</span>
              )}
            </Button>
          ))
        )}
        {sharing ? (
          <Button variant="outline" className="w-full" disabled={pending || wrong} onClick={() => run(null)}>
            Split and keep on this order
          </Button>
        ) : null}
      </div>
      {problem}
      <Button variant="ghost" className="w-full" onClick={onClose}>
        Cancel
      </Button>
    </TouchDialog>
  );
}
