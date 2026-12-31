import type { TerminalModule, TillOrder } from "#/lib/terminal-module";

import { GolfNewPassport } from "../components/golf-new-passport.tsx";
import { GolfOrderDetails } from "../components/golf-order-details.tsx";
import { golfTerminal, passportOf } from "./golf-terminal.ts";

const PASSPORT_WORDS = {
  showsExternalId: true,
  noteLabel: "Slip number",
  notePrefix: "Slip",
  paid: "This passport is paid. Added items go on a linked order, to pay once they are sent.",
  voided: "This passport is void. End its round to free the bag tag.",
};

// -----
// Everything golf connects to the register: its actions and its parts of the
// register's screens.
// -----
export const golfRegister = {
  ...golfTerminal,
  start: { label: "New passport", Panel: GolfNewPassport },
  details: GolfOrderDetails,
  orderWords: (order: TillOrder) => (passportOf(order) === null ? null : PASSPORT_WORDS),
  search: (order: TillOrder) => passportOf(order)?.number ?? null,
} satisfies TerminalModule;
