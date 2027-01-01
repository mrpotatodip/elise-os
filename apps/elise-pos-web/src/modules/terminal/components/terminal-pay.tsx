import type { TenderType } from "@repo/contracts";
import { Banknote, CreditCard } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Problem } from "#/components/ui/problem";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { cashTender, changeOf } from "../utils/terminal-actions.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalPayProps = {
  readonly tenders: readonly TenderType[];
  readonly orderIds: readonly string[];
  readonly due: number;
  readonly queue: TerminalQueue;
  // -----
  // Null for a tender that gives no change.
  // -----
  readonly onPaid: (change: number | null) => void;
};

// -----
// The exact amount, then the next whole notes above it, in hundredths.
// -----
const cashSuggestions = (due: number) =>
  [...new Set([due, ...[10_000, 50_000, 100_000].map((note) => due + ((note - (due % note)) % note))])].slice(0, 4);

export function TerminalPay({ tenders, orderIds, due, queue, onPaid }: TerminalPayProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const tender = tenders.find((each) => each.id === chosen) ?? cashTender(tenders) ?? tenders[0];
  if (tender === undefined) return null;
  const Icon = tender.kind === "cash" ? Banknote : CreditCard;
  const ready = !tender.needsReference || reference.trim() !== "";
  const pay = (tendered: number | null) =>
    queue.mutate(
      { type: "order.pay", orderIds, tenderTypeId: tender.id, tendered, reference },
      { onSuccess: (till) => onPaid(tender.givesChange ? changeOf(till) : null) },
    );
  const problem = <Problem problem={queue.problem} actions={["order.pay"]} />;
  const referenceField = tender.needsReference ? (
    <TerminalTextField
      title="Reference number"
      inputMode="text"
      value={reference}
      message={undefined}
      onBlur={() => undefined}
      onChange={(value) => {
        queue.clearProblem();
        setReference(value.slice(0, 100));
      }}
    />
  ) : null;

  return (
    <div className="space-y-3">
      {tenders.length === 1 ? null : (
        <div role="group" aria-label="Pay by" className="flex gap-2 overflow-x-auto">
          {tenders.map((each) => (
            <Button
              key={each.id}
              variant="outline"
              className="min-w-fit flex-1 px-3 text-[15px] aria-pressed:border-primary dark:aria-pressed:bg-secondary"
              aria-pressed={each.id === tender.id}
              onClick={() => {
                queue.clearProblem();
                setReference("");
                setChosen(each.id);
              }}
            >
              {each.name}
            </Button>
          ))}
        </div>
      )}
      {tender.givesChange ? (
        <TerminalAmountForm
          key={tender.id}
          label={tender.kind === "cash" ? "Cash received" : `${tender.name} received`}
          action="Record payment"
          keypad
          icon={<Icon aria-hidden className="size-5" />}
          suggestions={cashSuggestions(due)}
          due={due}
          before={referenceField}
          ready={ready}
          pending={queue.isPending}
          problem={problem}
          onEdit={queue.clearProblem}
          onSubmit={pay}
        />
      ) : (
        <form
          noValidate
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            pay(null);
          }}
        >
          {referenceField}
          {problem}
          <Button type="submit" className="min-h-14 w-full text-lg font-semibold" disabled={queue.isPending || !ready}>
            <Icon aria-hidden className="size-5" />
            Record payment
          </Button>
        </form>
      )}
    </div>
  );
}
