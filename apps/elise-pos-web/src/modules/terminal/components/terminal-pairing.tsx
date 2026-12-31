import { useForm } from "@tanstack/react-form";
import { REGEXP_ONLY_DIGITS_AND_CHARS } from "input-otp";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "#/components/ui/input-otp";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { PairingFormSchema, type PairingForm } from "../schemas/terminal-pairing-form.ts";
import { codeOf, pairingProblem } from "../utils/terminal-problems.ts";
import { TerminalColumn } from "./terminal-column.tsx";

const EMPTY: PairingForm = { code: "" };
// -----
// The API's pairing codes are this long.
// -----
const PAIRING_CODE_LENGTH = 10;
const FIRST_HALF = [0, 1, 2, 3, 4];
const SECOND_HALF = [5, 6, 7, 8, 9];

const slot = (index: number) => <InputOTPSlot key={index} index={index} />;

export function TerminalPairing() {
  const { pair } = useTerminalActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: PairingFormSchema },
    onSubmit: ({ value }) => pair.mutate(value.code),
  });
  return (
    <TerminalColumn>
      <form
        noValidate
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <header className="space-y-2">
          <h1 className="text-3xl font-medium tracking-tight">Let’s pair this terminal</h1>
          <p className="text-muted-foreground">
            Ask a manager for a pairing code. They can make one in the dashboard, under Terminals. You can use it once,
            within 24 hours.
          </p>
        </header>
        <form.Field name="code">
          {(field) => {
            const message = field.state.meta.errors[0]?.message;
            return (
              <div className="space-y-2">
                <InputOTP
                  aria-label="Pairing code"
                  aria-invalid={message !== undefined}
                  name={field.name}
                  value={field.state.value}
                  maxLength={PAIRING_CODE_LENGTH}
                  pattern={REGEXP_ONLY_DIGITS_AND_CHARS}
                  pasteTransformer={(pasted) => pasted.replaceAll(/[\s-]/gu, "")}
                  onBlur={field.handleBlur}
                  onChange={(value) => field.handleChange(value.toUpperCase())}
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  autoCorrect="off"
                  autoFocus
                >
                  <InputOTPGroup>{FIRST_HALF.map(slot)}</InputOTPGroup>
                  <InputOTPSeparator />
                  <InputOTPGroup>{SECOND_HALF.map(slot)}</InputOTPGroup>
                </InputOTP>
                {message === undefined ? null : <p className="text-sm text-status-danger">{message}</p>}
              </div>
            );
          }}
        </form.Field>
        {pair.error === null ? null : (
          <>
            <Alert variant="destructive">{pairingProblem(pair.error)}</Alert>
            {codeOf(pair.error) === "NOT_FOUND" ? <p className="text-sm">Ask a manager for a new code.</p> : null}
          </>
        )}
        <Button type="submit" size="compact" disabled={pair.isPending}>
          {pair.isPending ? "Pairing…" : "Pair"}
        </Button>
      </form>
    </TerminalColumn>
  );
}
