import type { LockerKey } from "@repo/contracts";
import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { TouchDialog } from "#/components/ui/touch-dialog";

import { LockerKeyFormSchema } from "../schemas/golf-locker-key-form.ts";
import { LOCKER_KEY_STATUS_WORDS } from "../utils/golf-words.ts";

export type GolfLockerKeyProps = {
  readonly lockerKey: LockerKey | null;
  readonly pending: boolean;
  // -----
  // What losing the key adds and where, or null when the till cannot say.
  // -----
  readonly lostCharge: string | null;
  readonly onLend: (keyNumber: string) => void;
  readonly onReturn: () => void;
  readonly onLose: () => void;
};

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
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={message !== undefined}
                  aria-describedby={message === undefined ? undefined : `${id}-error`}
                  autoComplete="off"
                />
                <Button type="submit" variant="outline" className="w-28 shrink-0 whitespace-nowrap" disabled={pending}>
                  Give key
                </Button>
              </span>
              {message === undefined ? null : (
                <span id={`${id}-error`} role="alert" className="block text-sm text-status-danger">
                  {message}
                </span>
              )}
            </div>
          );
        }}
      </form.Field>
    </form>
  );
}

export function GolfLockerKey({ lockerKey, pending, lostCharge, onLend, onReturn, onLose }: GolfLockerKeyProps) {
  const [losing, setLosing] = useState(false);
  return (
    <div className="space-y-2">
      {lockerKey === null ? null : (
        <p className="font-medium break-all">
          Key {lockerKey.number} {LOCKER_KEY_STATUS_WORDS[lockerKey.status]}
        </p>
      )}
      {lockerKey?.status === "out" ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={pending} onClick={onReturn}>
            Key returned
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => setLosing(true)}>
            Key lost
          </Button>
        </div>
      ) : (
        <LendForm key={lockerKey?.id ?? "none"} pending={pending} onLend={onLend} />
      )}
      {losing && lockerKey?.status === "out" ? (
        <TouchDialog title={`Mark key ${lockerKey.number} as lost?`} onClose={() => setLosing(false)}>
          <p>{lostCharge === null ? "This adds the lost-key charge to the order." : `This adds ${lostCharge}.`}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setLosing(false)}>
              Keep
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setLosing(false);
                onLose();
              }}
            >
              Add charge
            </Button>
          </div>
        </TouchDialog>
      ) : null}
    </div>
  );
}
