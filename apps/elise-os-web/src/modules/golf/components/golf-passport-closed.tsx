import type { RoundState } from "@repo/contracts";

import { ROUND_STATE_WORDS } from "../utils/golf-words.ts";

export type LeftPassport = {
  readonly orderId: string;
  readonly player: string;
  // -----
  // What was done last, and the round's state after it.
  // -----
  readonly done: string;
  readonly state: RoundState;
  readonly details: string;
};

// -----
// A paid passport leaves the desk once its round has ended and its key is in.
// The one being looked after says so here, until staff choose something else.
// -----
export function GolfPassportClosed({ passport }: { readonly passport: LeftPassport }) {
  return (
    <section aria-label="Passport" className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold break-words">{passport.player}</h2>
        <span className="rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground">
          {ROUND_STATE_WORDS[passport.state]}
        </span>
      </div>
      <p role="status" className="text-lg font-medium">
        {passport.done}. Passport closed.
      </p>
      <p className="text-sm break-words text-muted-foreground">{passport.details}</p>
    </section>
  );
}
