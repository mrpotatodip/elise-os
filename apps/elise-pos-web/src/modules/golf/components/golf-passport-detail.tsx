import type { TerminalCopy } from "@repo/contracts";
import { isRoundOver } from "@repo/golf";
import type { ReactNode } from "react";

import { Problem } from "#/components/ui/problem";
import type { ModuleQueue, TillOrder } from "#/modules/shared";

import type { TillPassport } from "../utils/golf-passport-actions.ts";
import type { GolfAction } from "../utils/golf-terminal.ts";
import { GolfBagTagForm } from "./golf-bag-tag-form.tsx";
import { GolfCaddieSelect } from "./golf-caddie-select.tsx";
import { GolfLockerKey } from "./golf-locker-key.tsx";
import { GolfRound } from "./golf-round.tsx";

export type GolfPassportDetailProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  readonly passport: TillPassport;
  readonly queue: ModuleQueue;
  readonly lostCharge: string | null;
  readonly onAct: (action: GolfAction) => void;
};

function Group({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-4 rounded-xl border bg-card p-5 shadow-control">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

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
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Group title="Round">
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
      </Group>
      <div className="space-y-4">
        <Group title="Locker">
          <GolfLockerKey
            lockerKey={passport.lockerKey}
            pending={queue.isPending}
            lostCharge={lostCharge}
            onLend={(keyNumber) => act({ type: "key.lend", orderId, keyNumber })}
            onReturn={() => act({ type: "key.return", orderId })}
            onLose={() => act({ type: "key.lose", orderId })}
          />
          <Problem problem={queue.problem} actions={["key.lend", "key.return", "key.lose"]} />
        </Group>
        <Group title="Bag">
          <GolfBagTagForm
            key={order.externalId}
            bagTag={order.externalId ?? ""}
            pending={queue.isPending}
            problem={<Problem problem={queue.problem} actions={["passport.tag"]} />}
            onEdit={queue.clearProblem}
            onSave={(bagTag) => act({ type: "passport.tag", orderId, bagTag })}
          />
        </Group>
      </div>
    </div>
  );
}
