import type { TerminalCopy } from "@repo/contracts";

import type { WebModules } from "#/lib/terminal-module";

import { modulesOn } from "./terminal-module-set.ts";
import type { TillOrder } from "./terminal-view.ts";

// -----
// The POS's payment check extension point (ADR 0024). The server asks the same
// module checks, and the first refusal answers.
// -----
export const paymentRefusalOf = (modules: WebModules, copy: TerminalCopy, order: TillOrder) =>
  modulesOn(modules, copy)
    .map(([, module]) => module.paymentCheck?.(order) ?? null)
    .find((refusal) => refusal !== null) ?? null;
