import type { BagDrop, DropBagBody, TerminalCopy } from "@repo/contracts";

import type { TillView } from "#/modules/shared";

// -----
// A bag is dropped before it has an order. The type says so, or a module
// action's narrowing would leave this one out.
// -----
export type BagDropAction = {
  readonly type: "bag.drop";
  readonly orderId?: never;
  readonly bagTag: string;
  readonly clubs: number;
};

export type BagReleaseAction = {
  readonly type: "bag.release";
  readonly orderId?: never;
  readonly bagDropId: string;
  readonly clubs: number;
};

export type GolfRegisterPart = { readonly bags: readonly BagDrop[] };

export const heldBags = (copy: TerminalCopy): GolfRegisterPart => ({ bags: copy.golf?.bags ?? [] });

export const registerBags = (parts: TillView["parts"]) =>
  // SAFETY: only golf writes the register's part under its name, always a `GolfRegisterPart`.
  (parts["golf"] as GolfRegisterPart | undefined)?.bags ?? [];

export const bagDropCommand = ({ bagTag, clubs }: BagDropAction, id: string) => {
  const body: DropBagBody = { id, bagTag, clubs };
  return { label: `Bag drop for tag ${bagTag}`, command: { type: "golf.drop_bag" as const, body } };
};

export const bagReleaseCommand = ({ bagDropId, clubs }: BagReleaseAction, bagTag: string) => ({
  label: `Release bag tag ${bagTag}`,
  command: { type: "golf.release_bag" as const, bagDropId, body: { clubs } },
});
