import { useForm } from "@tanstack/react-form";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

import { ApiFailure } from "#/lib/api-client";

import {
  DashboardInvitePasswordFormSchema,
  type DashboardInvitePasswordForm,
} from "../schemas/dashboard-invite-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardInvitePasswordProps = {
  readonly pending: boolean;
  readonly error: Error | null;
  readonly onSubmit: (password: string, email: string | undefined) => void;
};

const EMPTY: DashboardInvitePasswordForm = { password: "", repeat: "", email: "" };

const FIELDS = {
  email: { label: "Email", type: "email", autoComplete: "email" },
  password: { label: "New password", type: "password", autoComplete: "new-password" },
  repeat: { label: "Repeat password", type: "password", autoComplete: "new-password" },
} as const;

export function DashboardInvitePassword({ pending, error, onSubmit }: DashboardInvitePasswordProps) {
  // -----
  // An invite sent to a phone holds no email, which the answer says. The field
  // then stays, whatever the next try answers.
  // -----
  const [asksEmail, setAsksEmail] = useState(false);
  const needsEmail = asksEmail || (error instanceof ApiFailure && error.code === "EMAIL_REQUIRED");
  if (needsEmail && !asksEmail) setAsksEmail(true);
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardInvitePasswordFormSchema },
    onSubmit: ({ value }) => onSubmit(value.password, value.email === "" ? undefined : value.email),
  });
  const names = needsEmail ? (["email", "password", "repeat"] as const) : (["password", "repeat"] as const);
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {names.map((name) => (
        <form.Field key={name} name={name}>
          {(field) => {
            const message = field.state.meta.errors[0]?.message;
            const id = `invite-${name}`;
            return (
              <Field id={id} label={FIELDS[name].label} message={message}>
                <Input
                  id={id}
                  density="compact"
                  name={field.name}
                  type={FIELDS[name].type}
                  autoComplete={FIELDS[name].autoComplete}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={message !== undefined}
                  aria-describedby={message === undefined ? undefined : `${id}-error`}
                />
              </Field>
            );
          }}
        </form.Field>
      ))}
      {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
      <Button type="submit" size="large" className="w-full" disabled={pending}>
        {pending ? "Please wait…" : "Set password"}
      </Button>
    </form>
  );
}
