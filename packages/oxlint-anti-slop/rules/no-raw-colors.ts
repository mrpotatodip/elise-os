import { defineRule } from "@oxlint/plugins";

const PALETTE =
  "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
const RAW_PALETTE_CLASS = new RegExp(`(?:^|[\\s:])!?(?:[a-z]+-)*(?:${PALETTE})-\\d{2,3}(?:/\\d+)?!?(?:$|\\s)`);
const RAW_HEX_COLOR = /^#[0-9a-fA-F]{3,8}$|\[(?:[^\]]*_)?#[0-9a-fA-F]{3,8}(?:_[^\]]*)?\]/;

const rawColorIn = (value: string) =>
  value.split(/\s+/).find((word) => RAW_HEX_COLOR.test(word) || RAW_PALETTE_CLASS.test(` ${word} `));

/** Colors come from theme tokens, never a hex value or a raw palette class. Ported from ts-elise-lab. */
export const noRawColorsRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow hex colors and raw Tailwind palette classes in a web app." },
    messages: {
      rawColor: "Use a theme token (`text-muted-foreground`, `bg-card`, `text-status-danger`), not `{{value}}`.",
    },
  },
  createOnce(context) {
    return {
      Literal(node) {
        if (typeof node.value !== "string") return;
        const found = rawColorIn(node.value);
        if (found) context.report({ node, messageId: "rawColor", data: { value: found } });
      },
      TemplateElement(node) {
        const found = rawColorIn(node.value.cooked ?? node.value.raw);
        if (found) context.report({ node, messageId: "rawColor", data: { value: found } });
      },
    };
  },
});
