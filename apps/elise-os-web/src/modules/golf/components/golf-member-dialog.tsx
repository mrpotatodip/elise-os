import { useForm } from "@tanstack/react-form";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { DashboardFormDialog, DashboardTextField } from "#/modules/dashboard";

import { useGolfMemberActions, useGolfMemberCustomers } from "../hooks/use-golf-members.ts";
import { GolfMemberFormSchema } from "../schemas/golf-member-form.ts";

export type GolfMemberDialogProps = {
  readonly send: typeof fetch;
  readonly onClose: () => void;
};

type Picked = { readonly id: string; readonly name: string };

type CustomerPickProps = {
  readonly send: typeof fetch;
  readonly picked: Picked | undefined;
  readonly message: string | undefined;
  readonly onPick: (picked: Picked | undefined) => void;
};

// -----
// Only a person can be a member, so organisations are not offered.
// -----
function CustomerPick({ send, picked, message, onPick }: CustomerPickProps) {
  const [q, setQ] = useState("");
  const found = useGolfMemberCustomers(send, q.trim());
  const people = (found.data?.items ?? []).filter((each) => each.kind === "person");
  return (
    <div className="grid gap-2">
      <DashboardTextField
        id="member-customer"
        label="Customer"
        value={q}
        message={message}
        onChange={(value) => {
          setQ(value);
          onPick(undefined);
        }}
      />
      {picked !== undefined || q.trim() === "" || found.data === undefined ? null : people.length === 0 ? (
        <p className="text-sm text-muted-foreground">No customer who is a person has this name.</p>
      ) : (
        <ul aria-label="Matching customers" className="grid max-h-56 gap-1 overflow-y-auto">
          {people.map((each) => (
            <li key={each.id}>
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => {
                  setQ(each.name);
                  onPick({ id: each.id, name: each.name });
                }}
              >
                {each.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {picked === undefined ? null : <p className="text-sm text-muted-foreground">{picked.name} is picked.</p>}
    </div>
  );
}

export function GolfMemberDialog({ send, onClose }: GolfMemberDialogProps) {
  const { addMember } = useGolfMemberActions(send);
  const [picked, setPicked] = useState<Picked>();
  const form = useForm({
    defaultValues: { partyId: "", number: "" },
    validators: { onSubmit: GolfMemberFormSchema },
    onSubmit: ({ value }) => addMember.mutate(value, { onSuccess: onClose }),
  });
  return (
    <DashboardFormDialog
      title="Add member"
      action="Add member"
      pending={addMember.isPending}
      error={addMember.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="partyId">
        {(field) => (
          <CustomerPick
            send={send}
            picked={picked}
            message={field.state.meta.errors[0]?.message}
            onPick={(next) => {
              setPicked(next);
              field.handleChange(next?.id ?? "");
            }}
          />
        )}
      </form.Field>
      <form.Field name="number">
        {(field) => (
          <DashboardTextField
            id="member-number"
            label="Member number"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
