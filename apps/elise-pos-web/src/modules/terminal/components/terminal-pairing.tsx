import { useForm } from "@tanstack/react-form";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { PairingFormSchema, type PairingForm } from "../schemas/terminal-pairing-form.ts";
import { codeOf, pairingProblem } from "../utils/terminal-problems.ts";

const EMPTY: PairingForm = { code: "" };

export function TerminalPairing() {
  const { pair } = useTerminalActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: PairingFormSchema },
    onSubmit: ({ value }) => pair.mutate(value.code),
  });
  return (
    <form
      noValidate
      className="w-full max-w-md space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Pair this terminal</h1>
        <p className="text-muted-foreground">
          A manager makes the pairing code in the dashboard, under Terminals. It works once, for 24 hours.
        </p>
      </header>
      <form.Field name="code">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <label className="block space-y-2">
              <span className="block font-medium">Pairing code</span>
              <Input
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={message !== undefined}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="uppercase tracking-widest"
              />
              {message === undefined ? null : <span className="block text-sm text-status-danger">{message}</span>}
            </label>
          );
        }}
      </form.Field>
      {pair.error === null ? null : (
        <>
          <Alert variant="destructive">{pairingProblem(pair.error)}</Alert>
          {codeOf(pair.error) === "NOT_FOUND" ? <p className="text-sm">Ask a manager for a new code.</p> : null}
        </>
      )}
      <Button type="submit" className="w-full" disabled={pair.isPending}>
        {pair.isPending ? "Pairing…" : "Pair"}
      </Button>
    </form>
  );
}
