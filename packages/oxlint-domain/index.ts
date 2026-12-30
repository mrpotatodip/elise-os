import { eslintCompatPlugin } from "@oxlint/plugins";

import { noAmbientTimeOrRandomnessRule } from "./rules/no-ambient-time-or-randomness.ts";
import { noFloatMoneyRule } from "./rules/no-float-money.ts";

/** Rules for the core and every module: money is integer minor units, and time and IDs come in as arguments. */
const domainPlugin = eslintCompatPlugin({
  meta: { name: "domain" },
  rules: {
    "no-ambient-time-or-randomness": noAmbientTimeOrRandomnessRule,
    "no-float-money": noFloatMoneyRule,
  },
});

export default domainPlugin;
