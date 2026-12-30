import { RoundRatingSchema, type RoundRating, type RoundState, type SetRoundBody } from "@repo/contracts";
import { mayMoveRound, mayRateCaddie } from "@repo/golf";
import { useForm } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";

import { HolesPlayedFormSchema } from "../schemas/golf-passport-form.ts";

export type GolfRoundProps = {
  readonly state: RoundState;
  readonly holesPlayed: number | null;
  readonly rating: RoundRating | null;
  readonly pending: boolean;
  readonly onMark: (body: SetRoundBody) => void;
  readonly onRate: (rating: RoundRating) => void;
};

const STATES = {
  checked_in: "Checked in",
  started: "Started",
  finished: "Finished",
  partial: "Partial",
  cancelled: "Cancelled",
} satisfies Record<RoundState, string>;

const RATINGS = { poor: "Poor", fair: "Fair", good: "Good", excellent: "Excellent" } satisfies Record<
  RoundRating,
  string
>;

const MOVES = [
  { state: "started", label: "Start round" },
  { state: "finished", label: "Finish round" },
  { state: "cancelled", label: "Cancel round" },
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
                <p role="alert" className="text-destructive">
                  {message}
                </p>
              )}
            </div>
          );
        }}
      </form.Field>
      <Button type="submit" variant="secondary" disabled={pending}>
        Mark partial
      </Button>
    </form>
  );
}

// -----
// The round's state, the moves it may still make and the caddie's rating.
// -----
export function GolfRound({ state, holesPlayed, rating, pending, onMark, onRate }: GolfRoundProps) {
  return (
    <div className="space-y-2 py-2">
      <p className="text-sm font-medium">
        Round: {STATES[state]}
        {holesPlayed === null ? "" : `, ${holesPlayed} holes played`}
      </p>
      <div className="flex flex-wrap gap-2">
        {MOVES.filter((move) => mayMoveRound(state, move.state)).map((move) => (
          <Button key={move.state} variant="secondary" disabled={pending} onClick={() => onMark({ state: move.state })}>
            {move.label}
          </Button>
        ))}
      </div>
      {mayMoveRound(state, "partial") ? <GolfPartialForm pending={pending} onMark={onMark} /> : null}
      {mayRateCaddie(state) ? (
        <label className="block space-y-1">
          <span className="block text-sm font-medium">Caddie rating</span>
          <Select
            value={rating ?? ""}
            disabled={pending}
            onChange={(event) => {
              const chosen = RoundRatingSchema.safeParse(event.target.value);
              if (chosen.success) onRate(chosen.data);
            }}
          >
            <option value="">Not rated</option>
            {RoundRatingSchema.options.map((value) => (
              <option key={value} value={value}>
                {RATINGS[value]}
              </option>
            ))}
          </Select>
        </label>
      ) : null}
    </div>
  );
}
