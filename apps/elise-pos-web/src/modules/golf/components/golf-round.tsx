import {
  HolesSchema,
  RoundRatingSchema,
  type Holes,
  type RoundRating,
  type RoundState,
  type SetRoundBody,
} from "@repo/contracts";
import { isRoundOver, mayMoveRound, mayRateCaddie } from "@repo/golf";
import { useForm } from "@tanstack/react-form";
import { useId, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { OptionSelect } from "#/components/ui/select";
import { TouchDialog } from "#/components/ui/touch-dialog";

import { HolesPlayedFormSchema } from "../schemas/golf-passport-form.ts";

export type GolfRoundProps = {
  readonly state: RoundState;
  readonly holes: Holes | null;
  readonly holesPlayed: number | null;
  readonly rating: RoundRating | null;
  readonly pending: boolean;
  readonly onExtend: (holes: Holes) => void;
  readonly onMark: (body: SetRoundBody) => void;
  readonly onRate: (rating: RoundRating) => void;
};

const RATINGS = { poor: "Poor", fair: "Fair", good: "Good", excellent: "Excellent" } satisfies Record<
  RoundRating,
  string
>;

// -----
// The step a round takes next, its one filled button. Cancelling is apart.
// -----
const MOVES = [
  { state: "started", label: "Start round" },
  { state: "finished", label: "Finish round" },
] as const;

function GolfPartialForm({ pending, onMark }: Pick<GolfRoundProps, "pending" | "onMark">) {
  const form = useForm({
    defaultValues: { holesPlayed: "" },
    validators: { onSubmit: HolesPlayedFormSchema },
    onSubmit: ({ value }) => onMark({ state: "partial", holesPlayed: Number(value.holesPlayed) }),
  });

  return (
    <form
      noValidate
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="holesPlayed">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <div className="flex-1 space-y-1">
              <label className="block space-y-1">
                <span className="block text-sm font-medium">Holes played</span>
                <Input
                  className="min-h-12"
                  inputMode="numeric"
                  autoComplete="off"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={message !== undefined}
                />
              </label>
              {message === undefined ? null : (
                <p role="alert" className="text-sm text-status-danger">
                  {message}
                </p>
              )}
            </div>
          );
        }}
      </form.Field>
      <Button type="submit" variant="outline" disabled={pending}>
        Mark partial
      </Button>
    </form>
  );
}

export function GolfRound(props: GolfRoundProps) {
  const { state, holes, holesPlayed, rating, pending, onExtend, onMark, onRate } = props;
  const [cancelling, setCancelling] = useState(false);
  const ratingId = useId();
  // -----
  // A round with no holes recorded was booked for at least nine.
  // -----
  const extensions = isRoundOver(state)
    ? []
    : HolesSchema.options.map((option) => option.value).filter((each) => each > (holes ?? 9));
  return (
    <div className="space-y-3">
      {holes === null && holesPlayed === null ? null : (
        <p className="font-medium">
          {[holes === null ? "" : `${holes} holes`, holesPlayed === null ? "" : `${holesPlayed} holes played`]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
      {MOVES.filter((move) => mayMoveRound(state, move.state)).map((move) => (
        <Button key={move.state} className="w-full" disabled={pending} onClick={() => onMark({ state: move.state })}>
          {move.label}
        </Button>
      ))}
      {extensions.length === 0 ? null : (
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium whitespace-nowrap">Extend to</span>
          {extensions.map((each) => (
            <Button
              key={each}
              variant="outline"
              className="flex-1 px-1"
              aria-label={`Extend to ${each} holes`}
              disabled={pending}
              onClick={() => onExtend(each)}
            >
              {each}
            </Button>
          ))}
        </div>
      )}
      {mayMoveRound(state, "partial") ? <GolfPartialForm pending={pending} onMark={onMark} /> : null}
      {mayRateCaddie(state) ? (
        <div className="space-y-1">
          <Label htmlFor={ratingId}>Caddie rating</Label>
          <OptionSelect
            id={ratingId}
            options={[
              { value: "", label: "Not rated" },
              ...RoundRatingSchema.options.map((value) => ({ value, label: RATINGS[value] })),
            ]}
            value={rating ?? ""}
            disabled={pending}
            onValueChange={(next) => {
              const chosen = RoundRatingSchema.safeParse(next);
              if (chosen.success) onRate(chosen.data);
            }}
          />
        </div>
      ) : null}
      {mayMoveRound(state, "cancelled") ? (
        <Button variant="ghost" className="w-full text-sm" disabled={pending} onClick={() => setCancelling(true)}>
          Cancel round
        </Button>
      ) : null}
      {cancelling ? (
        <TouchDialog title="Cancel this round?" onClose={() => setCancelling(false)}>
          <p>Its fees that are not yet paid are voided. A cancelled round cannot be started again.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setCancelling(false)}>
              Keep round
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setCancelling(false);
                onMark({ state: "cancelled" });
              }}
            >
              Yes, cancel round
            </Button>
          </div>
        </TouchDialog>
      ) : null}
    </div>
  );
}
