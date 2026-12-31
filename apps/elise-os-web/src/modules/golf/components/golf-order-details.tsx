import { isRoundOver } from "@repo/golf";

import type { DetailsProps } from "#/lib/terminal-module";

import { type GolfAction, passportOf } from "../utils/golf-terminal.ts";
import { GolfBagTagForm } from "./golf-bag-tag-form.tsx";
import { GolfCaddieSelect } from "./golf-caddie-select.tsx";
import { GolfLockerKey } from "./golf-locker-key.tsx";
import { GolfRound } from "./golf-round.tsx";

// -----
// What a passport's order shows above its lines: the passport, its caddie, its
// round, its bag tag and its locker key.
// -----
export function GolfOrderDetails({ copy, order, queue }: DetailsProps) {
  const passport = passportOf(order);
  if (passport === null) return null;
  const orderId = order.id;
  const act = (action: GolfAction) => queue.mutate(action);
  return (
    <>
      <p className="break-all text-sm">
        Passport {passport.number} · Paper serial {passport.paperSerial}
      </p>
      {copy.golf === null ? null : (
        <GolfCaddieSelect
          caddies={copy.golf.caddies}
          value={passport.caddieId ?? ""}
          disabled={queue.isPending || isRoundOver(passport.state)}
          onChange={(caddieId) => {
            if (caddieId !== "") act({ type: "passport.set_caddie", orderId, caddieId });
          }}
        />
      )}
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
      {order.externalId === null ? null : <p className="break-all text-sm">Bag tag {order.externalId}</p>}
      <GolfBagTagForm
        key={order.externalId}
        bagTag={order.externalId ?? ""}
        pending={queue.isPending}
        onSave={(bagTag) => act({ type: "passport.tag", orderId, bagTag })}
      />
      <GolfLockerKey
        lockerKey={passport.lockerKey}
        pending={queue.isPending}
        onLend={(keyNumber) => act({ type: "key.lend", orderId, keyNumber })}
        onReturn={() => act({ type: "key.return", orderId })}
        onLose={() => act({ type: "key.lose", orderId })}
      />
    </>
  );
}
