import type { TerminalCopy } from "@repo/contracts";
import { useId, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Problem } from "#/components/ui/problem";
import { SearchSelect } from "#/components/ui/search-select";
import { TouchDialog } from "#/components/ui/touch-dialog";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { TerminalNewCustomer } from "./terminal-new-customer.tsx";

export type TerminalNewOrderProps = {
  readonly customers: TerminalCopy["customers"];
  readonly queue: TerminalQueue;
  readonly onOpen: (customerId: string | null, externalId: string) => void;
  readonly onClose: () => void;
};

// -----
// An order for a customer or with an external ID. A walk-in order needs neither,
// so it has its own button.
// -----
export function TerminalNewOrder({ customers, queue, onOpen, onClose }: TerminalNewOrderProps) {
  const [customerId, setCustomerId] = useState("");
  const [externalId, setExternalId] = useState("");
  const hintId = useId();
  const customerFieldId = useId();
  const picked = customers.find((each) => each.id === customerId);
  return (
    <TouchDialog title="New order for a customer" onClose={onClose}>
      <div className="space-y-2">
        {customers.length === 0 ? null : (
          <div className="space-y-1">
            <Label htmlFor={customerFieldId}>Customer</Label>
            <SearchSelect
              id={customerFieldId}
              searchLabel="Find customer"
              options={[
                { value: "", label: "Walk-in" },
                ...customers.map((customer) => ({ value: customer.id, label: customer.name })),
              ]}
              value={picked?.id ?? ""}
              onValueChange={setCustomerId}
            />
          </div>
        )}
        <TerminalNewCustomer queue={queue} onAdded={setCustomerId} />
      </div>
      <div className="space-y-1">
        <label className="block space-y-1">
          <span className="block text-sm font-medium">External ID</span>
          <Input
            maxLength={64}
            autoComplete="off"
            aria-describedby={hintId}
            value={externalId}
            onChange={(event) => {
              queue.clearProblem();
              setExternalId(event.target.value);
            }}
          />
        </label>
        <p id={hintId} className="text-sm text-muted-foreground">
          Optional. A number you hand out, such as a table tag.
        </p>
      </div>
      <Problem problem={queue.problem} actions={["order.open"]} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={queue.isPending} onClick={() => onOpen(picked?.id ?? null, externalId)}>
          Open order
        </Button>
      </div>
    </TouchDialog>
  );
}
