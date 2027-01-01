import { Problem } from "#/components/ui/problem";
import type { ScreenProps } from "#/modules/shared";

import type { PassportDetails } from "../utils/golf-passport-actions.ts";
import { type GolfAction, passportOf } from "../utils/golf-terminal.ts";
import { GolfPassportForm, type HandedOver } from "./golf-passport-form.tsx";

export type GolfNewPassportProps = Pick<ScreenProps, "copy" | "orders" | "queue" | "newId" | "newCustomer"> & {
  readonly onStarted: (orderId: string) => void;
  readonly onClose: () => void;
};

// -----
// Opens a passport, then its bag tag and locker key, each an action of its own.
// -----
export function GolfNewPassport(props: GolfNewPassportProps) {
  const { copy, orders, queue, newId, newCustomer, onStarted, onClose } = props;
  const act = (action: GolfAction, onSuccess?: () => void) => queue.mutate(action, onSuccess);
  const tagHeld = (bagTag: string) => {
    const wanted = bagTag.toLowerCase();
    const holder = orders.find((order) => wanted !== "" && order.externalId?.toLowerCase() === wanted);
    if (holder === undefined) return null;
    const passport = passportOf(holder);
    return passport === null
      ? `Order ${holder.number} already has this external ID`
      : `Passport ${passport.number} already has this bag tag`;
  };
  const openPassport = (details: PassportDetails, { bagTag, keyNumber }: HandedOver) => {
    const orderId = newId();
    act({ type: "passport.open", orderId, ...details }, () => {
      onStarted(orderId);
      if (bagTag !== "") act({ type: "passport.tag", orderId, bagTag });
      if (keyNumber !== "") act({ type: "key.lend", orderId, keyNumber });
    });
  };
  return (
    <GolfPassportForm
      customers={copy.customers}
      caddies={copy.golf?.caddies ?? []}
      members={copy.golf?.members ?? []}
      pending={queue.isPending}
      problem={<Problem problem={queue.problem} actions={["passport.open"]} />}
      tagHeld={tagHeld}
      newPlayer={newCustomer}
      onEdit={queue.clearProblem}
      onOpen={openPassport}
      onClose={onClose}
    />
  );
}
