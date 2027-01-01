import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { BagReleaseFormSchema } from "../schemas/golf-bag-drop-form.ts";

export type GolfBagRowProps = {
  readonly bagTag: string;
  readonly clubs: number;
  // -----
  // Who took the bag and when.
  // -----
  readonly taken: string;
  readonly status: "Paid" | "Not paid" | "No passport";
  readonly pending: boolean;
  readonly onEdit: () => void;
  readonly onRelease: (clubs: number) => void;
};

const counted = (clubs: number) => `${clubs} ${clubs === 1 ? "club" : "clubs"}`;

// -----
// A bag waiting at the caddie house. Releasing it counts the clubs again, and a
// count that differs from the bag drop is said before it is recorded (ADR 0047).
// -----
export function GolfBagRow({ bagTag, clubs, taken, status, pending, onEdit, onRelease }: GolfBagRowProps) {
  const [counting, setCounting] = useState(false);
  const id = useId();
  const form = useForm({
    defaultValues: { clubs: "" },
    validators: { onSubmit: BagReleaseFormSchema },
    onSubmit: ({ value }) => onRelease(Number(value.clubs)),
  });
  const owes = status === "Not paid";

  return (
    <li className="grid gap-3 rounded-xl border bg-card p-4 shadow-control">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="min-w-0 flex-1 text-lg font-semibold break-words tabular-nums">Tag {bagTag}</span>
        <Badge variant="neutral">{status}</Badge>
        <span className="text-sm text-muted-foreground tabular-nums">{`${counted(clubs)} · ${taken}`}</span>
        <Button
          variant="outline"
          aria-label={`Release tag ${bagTag}`}
          aria-expanded={counting}
          disabled={owes}
          onClick={() => {
            onEdit();
            setCounting(!counting);
          }}
        >
          Release
        </Button>
      </div>
      {counting && !owes ? (
        <form
          noValidate
          aria-label={`Release of tag ${bagTag}`}
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="clubs">
            {(field) => {
              const message = field.state.meta.errors[0]?.message;
              const typed = Number(field.state.value);
              return (
                <div className="space-y-1">
                  <label htmlFor={id} className="block text-sm font-medium">
                    Clubs counted now
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id={id}
                      inputMode="numeric"
                      autoComplete="off"
                      className="min-w-0 flex-1"
                      value={field.state.value}
                      onChange={(event) => {
                        onEdit();
                        field.handleChange(event.target.value);
                      }}
                      aria-invalid={message !== undefined}
                    />
                    <Button type="submit" disabled={pending}>
                      Confirm release
                    </Button>
                  </div>
                  {message === undefined ? null : (
                    <p role="alert" className="text-sm text-status-danger">
                      {message}
                    </p>
                  )}
                  {Number.isInteger(typed) && typed > 0 && typed !== clubs ? (
                    <p className="text-sm font-medium">The bag drop counted {counted(clubs)}.</p>
                  ) : null}
                </div>
              );
            }}
          </form.Field>
        </form>
      ) : null}
    </li>
  );
}
