import { useForm } from "@tanstack/react-form";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

import { useDashboardActions } from "../hooks/use-dashboard-actions.ts";
import { DashboardSignInFormSchema, type DashboardSignInForm } from "../schemas/dashboard-sign-in-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardAuthPage } from "./dashboard-auth-page.tsx";

const EMPTY: DashboardSignInForm = { email: "", password: "" };

export type DashboardSignInProps = {
  readonly onBack?: () => void;
};

export function DashboardSignIn({ onBack }: DashboardSignInProps) {
  const { signIn } = useDashboardActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardSignInFormSchema },
    onSubmit: ({ value }) => signIn.mutate(value),
  });
  return (
    <DashboardAuthPage title="Sign in" description="For staff with a login.">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        {(["email", "password"] as const).map((name) => (
          <form.Field key={name} name={name}>
            {(field) => {
              const message = field.state.meta.errors[0]?.message;
              return (
                <Field id={name} label={name === "email" ? "Email" : "Password"} message={message}>
                  <Input
                    id={name}
                    density="compact"
                    name={field.name}
                    type={name}
                    autoComplete={name === "email" ? "email" : "current-password"}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                    aria-invalid={message !== undefined}
                    aria-describedby={message === undefined ? undefined : `${name}-error`}
                  />
                </Field>
              );
            }}
          </form.Field>
        ))}
        {signIn.error === null ? null : <Alert>{dashboardProblem(signIn.error)}</Alert>}
        <Button type="submit" size="large" className="w-full" disabled={signIn.isPending}>
          {signIn.isPending ? "Please wait…" : "Sign in"}
        </Button>
      </form>
      {onBack === undefined ? null : (
        <Button variant="ghost" size="compact" onClick={onBack}>
          Back to the invite
        </Button>
      )}
    </DashboardAuthPage>
  );
}
