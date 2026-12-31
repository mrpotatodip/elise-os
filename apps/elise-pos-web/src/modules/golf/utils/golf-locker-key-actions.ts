import type { LockerKey, LostKeyLineBody, SyncCommand } from "@repo/contracts";

export type LockerKeyAction =
  | { readonly type: "key.lend"; readonly orderId: string; readonly keyNumber: string }
  | { readonly type: "key.return"; readonly orderId: string }
  | { readonly type: "key.lose"; readonly orderId: string };

export type LockerKeyCommand = Extract<
  SyncCommand,
  { type: "golf.lend_locker_key" | "golf.return_locker_key" | "golf.lose_locker_key" }
>;

type LostKeyPrice = Pick<LostKeyLineBody, "standardPrice" | "unitPrice" | "priceRowId">;

// -----
// What the terminal knows of the lost-key SKU: its price on this order, or null
// when the till cannot price it.
// -----
export type LostKeySale = {
  readonly skuId: string | null;
  readonly priceDataVersion: number;
  readonly price: (skuId: string) => LostKeyPrice | null;
};

export class LockerKeyRefusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LockerKeyRefusal";
  }
}

const keyOut = (key: LockerKey | null) => {
  if (key?.status !== "out") throw new LockerKeyRefusal("No locker key is out");
  return key;
};

const lostLine = (id: string, { skuId, priceDataVersion, price }: LostKeySale) => {
  if (skuId === null) throw new LockerKeyRefusal("Ask a manager to choose the lost-key SKU");
  const priced = price(skuId);
  if (priced === null) throw new LockerKeyRefusal("The lost-key SKU has no price");
  return { id, skuId, priceDataVersion, ...priced };
};

// -----
// `newId` names the loan when a key is given, and the charge's line when one is
// lost.
// -----
export const lockerKeyDraft = (
  key: LockerKey | null,
  action: LockerKeyAction,
  lost: LostKeySale,
  newId: () => string,
) => {
  const { orderId } = action;
  switch (action.type) {
    case "key.lend": {
      if (key?.status === "out") throw new LockerKeyRefusal(`Locker key ${key.number} is already out`);
      const body = { id: newId(), keyNumber: action.keyNumber };
      return { label: `Give locker key ${action.keyNumber}`, type: "golf.lend_locker_key" as const, orderId, body };
    }
    case "key.return": {
      const { id: loanId, number } = keyOut(key);
      return { label: `Return locker key ${number}`, type: "golf.return_locker_key" as const, orderId, loanId };
    }
    case "key.lose": {
      const { id: loanId, number } = keyOut(key);
      const label = `Lost locker key ${number}`;
      const body = lostLine(newId(), lost);
      return { label, type: "golf.lose_locker_key" as const, orderId, loanId, body };
    }
  }
};

// -----
// The passport's key once a queued action is applied.
// -----
export const queuedLockerKey = (key: LockerKey | null, command: LockerKeyCommand): LockerKey | null => {
  if (command.type === "golf.lend_locker_key") {
    return { id: command.body.id, number: command.body.keyNumber, status: "out" };
  }
  if (key?.id !== command.loanId) return key;
  return { ...key, status: command.type === "golf.return_locker_key" ? "returned" : "lost" };
};
