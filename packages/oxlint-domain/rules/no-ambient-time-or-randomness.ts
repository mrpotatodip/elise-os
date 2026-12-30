import { defineRule } from "@oxlint/plugins";

const BANNED_MEMBER_CALLS: ReadonlyArray<readonly [string, string]> = [
  ["Date", "now"],
  ["Math", "random"],
  ["crypto", "randomUUID"],
  ["crypto", "getRandomValues"],
];

/** The core and modules are deterministic: offline replay and tests give the same result (docs/standards/core-and-modules.md 1.4). */
export const noAmbientTimeOrRandomnessRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow reading the clock or a random source inside the core and modules.",
    },
    messages: {
      ambient:
        "No `{{name}}` in the core or a module. Take the time or the ID as an argument: the caller (an app or a command) supplies it, so offline replay and tests are deterministic.",
    },
  },
  createOnce(context) {
    return {
      NewExpression(node) {
        if (node.callee.type === "Identifier" && node.callee.name === "Date" && node.arguments.length === 0) {
          context.report({ node, messageId: "ambient", data: { name: "new Date()" } });
        }
      },
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== "MemberExpression" || callee.computed) return;
        if (callee.object.type !== "Identifier" || callee.property.type !== "Identifier") return;
        const objectName = callee.object.name;
        const propertyName = callee.property.name;
        if (BANNED_MEMBER_CALLS.some(([object, property]) => object === objectName && property === propertyName)) {
          context.report({ node, messageId: "ambient", data: { name: `${objectName}.${propertyName}()` } });
        }
      },
    };
  },
});
