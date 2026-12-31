import type { StartProps } from "#/lib/terminal-module";

import type { PassportDetails } from "../utils/golf-passport-actions.ts";
import type { GolfAction } from "../utils/golf-terminal.ts";
import { GolfPassportForm } from "./golf-passport-form.tsx";

// -----
// Golf's way to start an order: a passport, then its bag tag as an action of its
// own.
// -----
export function GolfNewPassport({ copy, queue, newId, newCustomer, onStart, onStarted, onClose }: StartProps) {
  const act = (action: GolfAction, onSuccess?: () => void) => queue.mutate(action, onSuccess);
  const openPassport = (details: PassportDetails, bagTag: string) => {
    const orderId = newId();
    onStart();
    act({ type: "passport.open", orderId, ...details }, () => {
      onStarted(orderId);
      if (bagTag !== "") act({ type: "passport.tag", orderId, bagTag });
    });
  };
  return (
    <GolfPassportForm
      customers={copy.customers}
      caddies={copy.golf?.caddies ?? []}
      pending={queue.isPending}
      newPlayer={newCustomer}
      onOpen={openPassport}
      onClose={onClose}
    />
  );
}
