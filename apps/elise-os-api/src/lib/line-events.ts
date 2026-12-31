import type { StaffContext, TerminalRef } from "@repo/db";

// -----
// What the POS tells a module about its lines (ADR 0037). `orderId` is the order
// the lines were asked for on, which a linked order may have taken them from.
// -----
export type AddedLines = {
  readonly terminal: TerminalRef;
  readonly staff: StaffContext;
  readonly orderId: string;
  readonly lineIds: readonly string[];
};

export type SplitLines = {
  readonly terminal: TerminalRef;
  readonly fromLineId: string;
  readonly toLineId: string;
};
