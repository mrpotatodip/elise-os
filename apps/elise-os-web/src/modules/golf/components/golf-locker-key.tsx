import type { LockerKey } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { useId } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { LockerKeyFormSchema } from "../schemas/golf-locker-key-form.ts";

export type GolfLockerKeyProps = {
  readonly lockerKey: LockerKey | null;
  readonly pending: boolean;
  readonly onLend: (keyNumber: string) => void;
  readonly onReturn: () => void;
  readonly onLose: () => void;
};

const STATUS_WORDS = { out: "is out", returned: "was returned", lost: "was lost" };

function LendForm({ pending, onLend }: Pick<GolfLockerKeyProps, "pending" | "onLend">) {
  const id = useId();
  const form = useForm({
    defaultValues: { keyNumber: "" },
    validators: { onSubmit: LockerKeyFormSchema },
    onSubmit: ({ value }) => onLend(value.keyNumber.trim()),
  });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="keyNumber">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <div className="space-y-1">
              <label htmlFor={id} className="block text-sm font-medium">
                Locker key
              </label>
              <span className="flex gap-2">
                <Input
                  id={id}
                  className="min-h-12"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={message !== undefined}
                  autoComplete="off"
                />
                <Button type="submit" variant="secondary" disabled={pending}>
                  Give key
                </Button>
              </span>
              {message === undefined ? null : <span className="block text-destructive">{message}</span>}
            </div>
          );
        }}
      </form.Field>
    </form>
  );
}

export function GolfLockerKey({ lockerKey, pending, onLend, onReturn, onLose }: GolfLockerKeyProps) {
  return (
    <div className="mt-3 space-y-2">
      {lockerKey === null ? null : (
        <p className="break-all text-sm">
          Key {lockerKey.number} {STATUS_WORDS[lockerKey.status]}
        </p>
      )}
      {lockerKey?.status === "out" ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={pending} onClick={onReturn}>
            Key returned
          </Button>
          <Button variant="secondary" disabled={pending} onClick={onLose}>
            Key lost
          </Button>
        </div>
      ) : (
        <LendForm key={lockerKey?.id ?? "none"} pending={pending} onLend={onLend} />
      )}
    </div>
  );
}
