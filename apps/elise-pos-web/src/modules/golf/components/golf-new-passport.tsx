import { Problem } from "#/components/ui/problem";
import type { ScreenProps } from "#/modules/shared";

import { registerBags } from "../utils/golf-bag-actions.ts";
import type { PassportDetails } from "../utils/golf-passport-actions.ts";
import type { GolfAction } from "../utils/golf-terminal.ts";
import { GolfPassportForm, type HandedOver } from "./golf-passport-form.tsx";

export type GolfNewPassportProps = Pick<ScreenProps, "copy" | "parts" | "queue" | "newId" | "newCustomer"> & {
  readonly onStarted: (orderId: string) => void;
  readonly onClose: () => void;
};

// -----
// Opens a passport from a dropped bag or with none, then lends its locker key,
// an action of its own.
// -----
export function GolfNewPassport(props: GolfNewPassportProps) {
  const { copy, parts, queue, newId, newCustomer, onStarted, onClose } = props;
  const act = (action: GolfAction, onSuccess?: () => void) => queue.mutate(action, onSuccess);
  const openPassport = (details: PassportDetails, { keyNumber }: HandedOver) => {
    const orderId = newId();
    act({ type: "passport.open", orderId, ...details }, () => {
      onStarted(orderId);
      if (keyNumber !== "") act({ type: "key.lend", orderId, keyNumber });
    });
  };
  return (
    <GolfPassportForm
      customers={copy.customers}
      caddies={copy.golf?.caddies ?? []}
      members={copy.golf?.members ?? []}
      bags={registerBags(parts).filter((bag) => bag.passportOrderId === null)}
      pending={queue.isPending}
      problem={<Problem problem={queue.problem} actions={["passport.open"]} />}
      newPlayer={newCustomer}
      onEdit={queue.clearProblem}
      onOpen={openPassport}
      onClose={onClose}
    />
  );
}
