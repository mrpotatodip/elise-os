import { useForm } from "@tanstack/react-form";
import { Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Problem } from "#/components/ui/problem";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { CustomerFormSchema, type CustomerForm } from "../schemas/terminal-customer-form.ts";
import { newId } from "../utils/terminal-actions.ts";

export type TerminalNewCustomerProps = {
  readonly queue: TerminalQueue;
  readonly onAdded: (partyId: string) => void;
};

const EMPTY: CustomerForm = { name: "" };

type NameFormProps = TerminalNewCustomerProps & { readonly onClose: () => void };

function NameForm({ queue, onAdded, onClose }: NameFormProps) {
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: CustomerFormSchema },
    onSubmit: ({ value }) => {
      const partyId = newId();
      const action = { type: "customer.add" as const, partyId, name: value.name.trim() };
      queue.mutate(action, {
        onSuccess: () => {
          onAdded(partyId);
          onClose();
        },
      });
    },
  });
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <label className="block space-y-1">
              <span className="block text-sm font-medium">Customer name</span>
              <Input
                className="min-h-12"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={message !== undefined}
                autoCapitalize="words"
                autoComplete="off"
              />
              {message === undefined ? null : (
                <span role="alert" className="block text-sm text-status-danger">
                  {message}
                </span>
              )}
            </label>
          );
        }}
      </form.Field>
      <Problem problem={queue.problem} actions={["customer.add"]} />
      <div className="space-y-2 border-t pt-4">
        <Button type="submit" className="min-h-14 w-full text-lg font-semibold" disabled={queue.isPending}>
          Add customer
        </Button>
        <Button variant="ghost" className="w-full" onClick={onClose}>
          Cancel new customer
        </Button>
      </div>
    </form>
  );
}

export function TerminalNewCustomer({ queue, onAdded }: TerminalNewCustomerProps) {
  const [adding, setAdding] = useState(false);
  if (adding) return <NameForm queue={queue} onAdded={onAdded} onClose={() => setAdding(false)} />;
  return (
    <Button variant="outline" className="w-full" onClick={() => setAdding(true)}>
      <Plus aria-hidden className="size-4" />
      New customer
    </Button>
  );
}
