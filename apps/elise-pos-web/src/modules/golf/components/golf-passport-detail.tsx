import type { TerminalCopy } from "@repo/contracts";
import { isRoundOver } from "@repo/golf";

import { Problem } from "#/components/ui/problem";
import type { ModuleQueue, TillOrder } from "#/modules/shared";

import { BagTagFormSchema, CartFormSchema } from "../schemas/golf-passport-form.ts";
import type { TillPassport } from "../utils/golf-passport-actions.ts";
import type { GolfAction } from "../utils/golf-terminal.ts";
import { ROUND_HELP_WORDS } from "../utils/golf-words.ts";
import { GolfCaddieSelect } from "./golf-caddie-select.tsx";
import { GolfGroup } from "./golf-group.tsx";
import { GolfLockerKey } from "./golf-locker-key.tsx";
import { GolfNumberForm } from "./golf-number-form.tsx";
import { GolfRound } from "./golf-round.tsx";

export type GolfPassportDetailProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  readonly passport: TillPassport;
  readonly queue: ModuleQueue;
  readonly lostCharge: string | null;
  readonly onAct: (action: GolfAction) => void;
};

// -----
// What the front desk looks after on a passport: its round and caddie, its bag
// tag and its locker key.
// -----
export function GolfPassportDetail(props: GolfPassportDetailProps) {
  const { copy, order, passport, queue, lostCharge, onAct } = props;
  const orderId = order.id;
  const act = (action: GolfAction) => {
    onAct(action);
    queue.mutate(action);
  };
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <GolfGroup title="Round" description={ROUND_HELP_WORDS[passport.state]}>
        {copy.golf === null ? null : (
          <GolfCaddieSelect
            caddies={copy.golf.caddies}
            value={passport.caddieId ?? ""}
            disabled={queue.isPending || isRoundOver(passport.state)}
            clearable={passport.caddieId === null}
            onChange={(caddieId) => {
              if (caddieId !== "") act({ type: "passport.set_caddie", orderId, caddieId });
            }}
          />
        )}
        <GolfNumberForm
          key={passport.cartNumber}
          label="Cart number"
          saveLabel="Save cart number"
          value={passport.cartNumber ?? ""}
          maxLength={16}
          schema={CartFormSchema}
          disabled={queue.isPending || isRoundOver(passport.state)}
          problem={<Problem problem={queue.problem} actions={["passport.set_cart"]} />}
          onEdit={queue.clearProblem}
          onSave={(cartNumber) => act({ type: "passport.set_cart", orderId, cartNumber: cartNumber || null })}
        />
        <Problem
          problem={queue.problem}
          actions={["passport.set_caddie", "passport.set_round", "passport.set_rating", "passport.extend_round"]}
        />
        <GolfRound
          state={passport.state}
          holes={passport.holes}
          holesPlayed={passport.holesPlayed}
          rating={passport.rating}
          pending={queue.isPending}
          onExtend={(holes) => act({ type: "passport.extend_round", orderId, holes })}
          onMark={(body) => act({ type: "passport.set_round", orderId, body })}
          onRate={(rating) => act({ type: "passport.set_rating", orderId, rating })}
        />
      </GolfGroup>
      <div className="flex flex-col gap-4">
        <GolfGroup
          title="Locker"
          description={
            passport.lockerKey?.status === "out"
              ? "Mark the key when it comes back, or if the player lost it."
              : "Enter the number on the key you’re handing to the player."
          }
        >
          <GolfLockerKey
            lockerKey={passport.lockerKey}
            pending={queue.isPending}
            lostCharge={lostCharge}
            onLend={(keyNumber) => act({ type: "key.lend", orderId, keyNumber })}
            onReturn={() => act({ type: "key.return", orderId })}
            onLose={() => act({ type: "key.lose", orderId })}
          />
          <Problem problem={queue.problem} actions={["key.lend", "key.return", "key.lose"]} />
        </GolfGroup>
        <GolfGroup title="Bag" description="Enter the number on the player’s bag tag, then save.">
          <GolfNumberForm
            key={order.externalId}
            label="Bag tag"
            saveLabel="Save bag tag"
            value={order.externalId ?? ""}
            maxLength={64}
            schema={BagTagFormSchema}
            disabled={queue.isPending}
            problem={<Problem problem={queue.problem} actions={["passport.tag"]} />}
            onEdit={queue.clearProblem}
            onSave={(bagTag) => act({ type: "passport.tag", orderId, bagTag })}
          />
        </GolfGroup>
      </div>
    </div>
  );
}
