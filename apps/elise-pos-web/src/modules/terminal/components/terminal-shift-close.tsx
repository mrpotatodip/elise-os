import type { TerminalCopy } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { CountFormSchema, type CountForm } from "../schemas/terminal-amount-form.ts";
import { formatAmount, parseAmount } from "../utils/terminal-money.ts";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalShiftCloseProps = {
  // -----
  // Null for a shift this terminal opened that the server does not have yet.
  // -----
  readonly shift: TerminalCopy["openShift"];
  readonly openedBy: string | null;
  readonly openOrders: number;
  readonly pending: boolean;
  readonly problem: ReactNode;
  readonly onClose: (countedCash: number, reason: string) => void;
  readonly onKeepSelling: () => void;
};

const EMPTY: CountForm = { amount: "", reason: "" };

const timeOf = (at: string) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const summaryOf = (shift: TerminalShiftCloseProps["shift"], openedBy: string | null, openOrders: number): string => {
  const opened =
    shift === null
      ? []
      : [
          `Opened ${timeOf(shift.openedAt)}${openedBy === null ? "" : ` by ${openedBy}`}`,
          `float ${formatAmount(shift.openingFloat)}`,
        ];
  const carried =
    openOrders === 0 ? [] : [`${openOrders} open ${openOrders === 1 ? "order carries" : "orders carry"} over`];
  return [...opened, ...carried].join(" · ");
};

// -----
// The count is blind (ADR 0013): this screen never says what cash it expects.
// The count is read back once before the close, which cannot be undone.
// -----
export function TerminalShiftClose(props: TerminalShiftCloseProps) {
  const { shift, openedBy, openOrders, pending, problem, onClose, onKeepSelling } = props;
  const [review, setReview] = useState<{ readonly countedCash: number; readonly reason: string } | null>(null);
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: CountFormSchema },
    onSubmit: ({ value }) => {
      const countedCash = parseAmount(value.amount);
      if (countedCash !== null) setReview({ countedCash, reason: value.reason });
    },
  });
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold">Close shift</h2>
        <p className="text-muted-foreground">{summaryOf(shift, openedBy, openOrders)}</p>
      </div>
      {review === null ? (
        <form
          noValidate
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="amount">
            {(field) => (
              <TerminalTextField
                title="Counted cash"
                inputMode="decimal"
                value={field.state.value}
                message={field.state.meta.errors[0]?.message}
                onBlur={field.handleBlur}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
          <form.Field name="reason">
            {(field) => (
              <TerminalTextField
                title="Reason"
                hint="Always needed: a note on this count, even if you expect it to match."
                inputMode="text"
                value={field.state.value}
                message={field.state.meta.errors[0]?.message}
                onBlur={field.handleBlur}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
          <Button type="submit" className="w-full">
            Review count
          </Button>
          <Button variant="ghost" className="w-full" onClick={onKeepSelling}>
            Keep selling
          </Button>
        </form>
      ) : (
        <div className="space-y-3">
          <Card>
            <p className="text-sm text-muted-foreground">You counted</p>
            <p className="text-3xl font-semibold tabular-nums">{formatAmount(review.countedCash)}</p>
            <p className="text-sm break-words">Reason: {review.reason}</p>
          </Card>
          <p className="text-sm">The difference shows after the close. A closed shift cannot be changed.</p>
          {problem}
          <Button className="w-full" disabled={pending} onClick={() => onClose(review.countedCash, review.reason)}>
            Close shift
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => setReview(null)}>
            Count again
          </Button>
        </div>
      )}
    </div>
  );
}
