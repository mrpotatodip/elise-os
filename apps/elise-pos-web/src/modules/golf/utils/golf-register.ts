import type { TerminalModule, TillOrder } from "#/modules/shared";

import { GolfScreen } from "../components/golf-screen.tsx";
import { passportOf } from "./golf-passport-actions.ts";
import { golfTerminal } from "./golf-terminal.ts";
import { LOCKER_KEY_STATUS_WORDS, PASSPORT_WORDS, ROUND_STATE_WORDS } from "./golf-words.ts";

// -----
// The two lines the register shows on a passport's order: what is going on, then
// which passport it is.
// -----
const summary = (order: TillOrder) => {
  const passport = passportOf(order);
  if (passport === null) return null;
  const { number, paperSerial, state, lockerKey } = passport;
  const now = [
    ROUND_STATE_WORDS[state],
    ...(lockerKey === null ? [] : [`Key ${lockerKey.number} ${LOCKER_KEY_STATUS_WORDS[lockerKey.status]}`]),
    ...(order.externalId === null ? [] : [`Bag tag ${order.externalId}`]),
  ];
  return `${now.join(" · ")}\nPassport ${number} · Paper serial ${paperSerial}`;
};

// -----
// Everything golf connects to the register: its actions, its front desk screen
// and its words on an order.
// -----
export const golfRegister = {
  ...golfTerminal,
  screen: { label: "Front desk", Screen: GolfScreen },
  summary,
  orderWords: (order: TillOrder) => (passportOf(order) === null ? null : PASSPORT_WORDS),
  search: (order: TillOrder) => passportOf(order)?.number ?? null,
} satisfies TerminalModule;
