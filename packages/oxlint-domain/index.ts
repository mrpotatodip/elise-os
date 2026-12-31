import { eslintCompatPlugin } from "@oxlint/plugins";

import { moduleBoundaryRule } from "./rules/module-boundary.ts";
import { noAmbientTimeOrRandomnessRule } from "./rules/no-ambient-time-or-randomness.ts";
import { noFloatMoneyRule } from "./rules/no-float-money.ts";

/** Rules for the core and every module: money is integer minor units, time and IDs come in as arguments, and no code imports a module it does not build on. */
const domainPlugin = eslintCompatPlugin({
  meta: { name: "domain" },
  rules: {
    "module-boundary": moduleBoundaryRule,
    "no-ambient-time-or-randomness": noAmbientTimeOrRandomnessRule,
    "no-float-money": noFloatMoneyRule,
  },
});

export default domainPlugin;
