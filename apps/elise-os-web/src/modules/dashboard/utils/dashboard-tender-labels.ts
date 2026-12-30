import type { TenderKind, TenderType } from "@repo/contracts";

const KINDS = {
  cash: "Cash",
  card: "Card",
  e_wallet: "E-wallet",
  bank: "Bank",
  custom: "Other",
} satisfies Record<TenderKind, string>;

export const TENDER_TRAITS = [
  { name: "opensDrawer", label: "Opens the drawer" },
  { name: "needsReference", label: "Needs a reference number" },
  { name: "givesChange", label: "Gives change" },
  { name: "takesTips", label: "Takes tips" },
] as const;

export const tenderKindLabel = (kind: TenderKind) => KINDS[kind];

export const tenderTraits = (tender: TenderType) =>
  TENDER_TRAITS.filter((trait) => tender[trait.name]).map((trait) => trait.label);
