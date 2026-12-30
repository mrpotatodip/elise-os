import { defineRule } from "@oxlint/plugins";

const FLOAT_CALLS = new Set(["parseFloat"]);
const FLOAT_METHODS = new Set(["toFixed", "toPrecision"]);

/** Money in the core and modules is integer minor units and rates are integer basis points (docs/standards/core-and-modules.md 1.1). */
export const noFloatMoneyRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow decimal number literals, parseFloat, toFixed and toPrecision in the core and modules.",
    },
    messages: {
      decimalLiteral:
        "No decimal literal in the core or a module. Amounts are integer minor units (centavos) and rates are integer basis points (12% VAT is 1200).",
      floatCall:
        "No `{{name}}` in the core or a module. Parse amounts to integer minor units at the edge, and format them only in the UI.",
    },
  },
  createOnce(context) {
    return {
      Literal(node) {
        if (typeof node.value === "number" && !Number.isInteger(node.value)) {
          context.report({ node, messageId: "decimalLiteral" });
        }
      },
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type === "Identifier" && FLOAT_CALLS.has(callee.name)) {
          context.report({ node, messageId: "floatCall", data: { name: callee.name } });
          return;
        }
        if (callee.type !== "MemberExpression" || callee.computed || callee.property.type !== "Identifier") return;
        const name = callee.property.name;
        const isNumberParse =
          callee.object.type === "Identifier" && callee.object.name === "Number" && name === "parseFloat";
        if (isNumberParse || FLOAT_METHODS.has(name)) {
          context.report({ node, messageId: "floatCall", data: { name } });
        }
      },
    };
  },
});
