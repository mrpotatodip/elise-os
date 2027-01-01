import { type WriteError, writeQuery as sharedWriteQuery } from "#/lib/write-query";

import type { Effect } from "effect";

// -----
// What golf's own constraints answer, on top of the shared ones.
// -----
const GOLF_REFUSALS = new Map([
  ["golf_bag_drops_tag", { code: "BAG_DROP_TAG_TAKEN", message: "Another bag has this tag" }],
  ["golf_passports_paper_serial", { code: "PAPER_SERIAL_TAKEN", message: "A passport has this paper serial" }],
  ["golf_outlets_name", { code: "OUTLET_NAME_TAKEN", message: "An outlet of this store has this name" }],
  ["golf_passports_number", { code: "PASSPORT_NUMBER_TAKEN", message: "A passport has this number" }],
  ["golf_caddies_active_number", { code: "CADDIE_NUMBER_TAKEN", message: "An active caddie has this number" }],
  ["golf_memberships_number", { code: "MEMBER_NUMBER_TAKEN", message: "A membership has this number" }],
  ["golf_memberships_active_holder", { code: "MEMBERSHIP_ACTIVE", message: "This person is a member already" }],
  ["golf_locker_keys_out", { code: "LOCKER_KEY_ALREADY_OUT", message: "This passport has a locker key out" }],
]);

export const writeQuery = <Result>(run: () => Promise<Result>): Effect.Effect<Result, WriteError> =>
  sharedWriteQuery(run, GOLF_REFUSALS);
