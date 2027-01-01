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
  const [ending, setEnding] = useState<number | null>(null);
  const form = useForm({
    defaultValues: { holesPlayed: "" },
    validators: { onSubmit: HolesPlayedFormSchema },
    onSubmit: ({ value }) => setEnding(Number(value.holesPlayed)),
  });

  return (
    <>
      {ending === null ? null : (
        <TouchDialog title={`End the round after ${ending} holes?`} onClose={() => setEnding(null)}>
          <p>A partial round cannot be started again, and its holes cannot be changed.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setEnding(null)}>
              Keep playing
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setEnding(null);
                onMark({ state: "partial", holesPlayed: ending });
              }}
            >
              Yes, end round
            </Button>
          </div>
        </TouchDialog>
      )}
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
    </>
  );
}

export function GolfRound(props: GolfRoundProps) {
  const { state, holes, holesPlayed, rating, pending, onExtend, onMark, onRate } = props;
  const [cancelling, setCancelling] = useState(false);
  // -----
  // "Finish round" takes the place of "Start round", so a second tap would end
  // the round: it asks first.
  // -----
  const [finishing, setFinishing] = useState(false);
  const [extending, setExtending] = useState<Holes | null>(null);
  const ratingId = useId();
  // -----
  // A round with no holes recorded was booked for at least nine.
  // -----
  const extensions = isRoundOver(state)
    ? []
    : HolesSchema.options.map((option) => option.value).filter((each) => each > (holes ?? 9));
  const verb = holes === null ? "Set" : "Extend";
  const moves = MOVES.filter((move) => mayMoveRound(state, move.state));
  const movable = moves.length > 0 || mayMoveRound(state, "partial") || mayMoveRound(state, "cancelled");
  return (
    <div className="space-y-4">
      {extensions.length === 0 ? (
        <p className="font-medium">
          {[
            holes === null ? "Holes not set" : `${holes} holes`,
            holesPlayed === null ? "" : `${holesPlayed} holes played`,
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
      ) : (
        <div className="space-y-1">
          <p className="text-sm font-medium">Holes</p>
          <div className="flex flex-wrap gap-2">
            <p className="flex min-h-12 min-w-32 flex-1 items-center rounded-lg bg-muted px-3 font-semibold">
              {holes === null ? "Not set" : `${holes} holes`}
            </p>
            {extensions.map((each) => (
              <Button
                key={each}
                variant="outline"
                className="min-w-28 whitespace-nowrap"
                aria-label={`${verb} to ${each} holes`}
                disabled={pending}
                onClick={() => setExtending(each)}
              >
                {verb} to {each}
              </Button>
            ))}
          </div>
        </div>
      )}
      {extending === null ? null : (
        <TouchDialog title={`${verb} to ${extending} holes?`} onClose={() => setExtending(null)}>
          <p>A round can be made longer, never shorter. This adds no fee: sell any fee on the order.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setExtending(null)}>
              Keep holes
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setExtending(null);
                onExtend(extending);
              }}
            >
              {holes === null ? "Set holes" : "Extend round"}
            </Button>
          </div>
        </TouchDialog>
      )}
      {finishing ? (
        <TouchDialog title="Finish this round?" onClose={() => setFinishing(false)}>
          <p>A finished round cannot be started again or made longer.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setFinishing(false)}>
              Keep playing
            </Button>
            <Button
              disabled={pending}
              onClick={() => {
                setFinishing(false);
                onMark({ state: "finished" });
              }}
            >
              Yes, finish round
            </Button>
          </div>
        </TouchDialog>
      ) : null}
      {mayRateCaddie(state) ? (
        <div className="space-y-1">
          <Label htmlFor={ratingId}>Caddie rating</Label>
          <OptionSelect
            id={ratingId}
            options={[
              ...(rating === null ? [{ value: "", label: "Not rated" }] : []),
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
      {movable ? (
        <div className="space-y-2 border-t pt-4">
          {moves.map((move) => (
            <Button
              key={move.state}
              className="min-h-14 w-full text-lg font-semibold"
              disabled={pending}
              onClick={() => (move.state === "finished" ? setFinishing(true) : onMark({ state: move.state }))}
            >
              {move.label}
            </Button>
          ))}
          {mayMoveRound(state, "partial") ? <GolfPartialForm pending={pending} onMark={onMark} /> : null}
          {mayMoveRound(state, "cancelled") ? (
            <Button variant="ghost" className="w-full" disabled={pending} onClick={() => setCancelling(true)}>
              Cancel round
            </Button>
          ) : null}
        </div>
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
