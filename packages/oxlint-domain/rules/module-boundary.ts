import { defineRule } from "@oxlint/plugins";
import { dirname, relative, resolve, sep } from "node:path";

export type ModuleBoundaryOptions = {
  readonly root: string;
  // -----
  // Each module and the modules it needs, directly or not.
  // -----
  readonly modules: Readonly<Record<string, readonly string[]>>;
  // -----
  // The module whose code the shared code is: the apps' own routes and screens.
  // -----
  readonly base: string;
  // -----
  // What a shared package's barrel exports from each module's folder.
  // -----
  readonly exported: Readonly<Record<string, Readonly<Record<string, string>>>>;
  // -----
  // A barrel passes a module's exports on. A route file shows a module's screen.
  // -----
  readonly allow?: "reexports" | "screens";
};

type Source = { readonly type: string; readonly value?: unknown } | null | undefined;
type Named = { readonly name?: string; readonly value?: unknown };

const textOf = (node: Source) => (typeof node?.value === "string" ? node.value : null);
const nameOf = (node: Named) => node.name ?? String(node.value);

/** Shared code and a lower module never import a higher module (ADR 0036). */
export const moduleBoundaryRule = defineRule({
  meta: {
    type: "problem",
    schema: [{ type: "object" }],
    docs: { description: "Disallow an import of a module by code that does not build on it, outside a wiring file." },
    messages: {
      boundary:
        "`{{what}}` belongs to the `{{target}}` module, which `{{importer}}` does not build on. Connect it in a wiring file (core-and-modules 2.6).",
      wholeBarrel: "Import from `{{what}}` by name: taking all of it takes every module's code (core-and-modules 2.6).",
    },
  },
  createOnce(context) {
    let options: ModuleBoundaryOptions;
    let folder: RegExp;
    let file = "";
    let importer = "";

    const moduleOf = (path: string) => folder.exec(path)?.slice(1).find(Boolean) ?? null;

    const mayUse = (target: string) => target === importer || options.modules[importer]?.includes(target) === true;

    const pathOf = (specifier: string) => {
      if (specifier.startsWith(".")) {
        return relative(options.root, resolve(dirname(context.filename), specifier))
          .split(sep)
          .join("/");
      }
      if (specifier.startsWith("#/")) return `${/^apps\/[^/]+/.exec(file)?.[0]}/src/${specifier.slice(2)}`;
      return specifier.startsWith("@repo/") ? `packages/${specifier.slice("@repo/".length)}` : specifier;
    };

    const check = (node: Parameters<typeof context.report>[0]["node"], what: string, target: string | null) => {
      if (target !== null && !mayUse(target)) {
        context.report({ node, messageId: "boundary", data: { what, target, importer } });
      }
    };

    const checkSource = (source: Source) => {
      const specifier = textOf(source);
      if (source === null || source === undefined || specifier === null) return;
      if (options.allow === "screens" && /^#\/modules\/[^/]+$/.test(specifier)) return;
      check(source as never, specifier, moduleOf(pathOf(specifier)));
    };

    const checkName = (node: Parameters<typeof context.report>[0]["node"], barrel: string, name: string) => {
      check(node, name, options.exported[barrel]?.[name] ?? null);
    };

    const checkWhole = (node: Parameters<typeof context.report>[0]["node"], source: Source) => {
      const specifier = textOf(source);
      const names = specifier === null ? undefined : options.exported[specifier];
      if (names !== undefined && Object.values(names).some((target) => !mayUse(target))) {
        context.report({ node, messageId: "wholeBarrel", data: { what: specifier } });
      }
    };

    return {
      before() {
        options = context.options[0] as never;
        const names = Object.keys(options.modules).join("|");
        folder = new RegExp(
          `^(?:packages/(${names})|packages/(?:contracts|db)/src/(${names})|apps/[^/]+/src/modules/(${names}))(?:/|$)`,
        );
        file = relative(options.root, context.filename).split(sep).join("/");
        importer = moduleOf(file) ?? options.base;
      },
      ImportDeclaration(node) {
        checkSource(node.source);
        const barrel = textOf(node.source) ?? "";
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier") checkName(specifier, barrel, nameOf(specifier.imported));
          if (specifier.type === "ImportNamespaceSpecifier") checkWhole(specifier, node.source);
        }
      },
      ExportNamedDeclaration(node) {
        if (options.allow === "reexports" || node.source === null) return;
        checkSource(node.source);
        const barrel = textOf(node.source) ?? "";
        for (const specifier of node.specifiers) checkName(specifier, barrel, nameOf(specifier.local));
      },
      ExportAllDeclaration(node) {
        if (options.allow === "reexports") return;
        checkSource(node.source);
        checkWhole(node, node.source);
      },
      ImportExpression(node) {
        checkSource(node.source as Source);
      },
      TSImportType(node) {
        const { source, argument } = node as { source?: Source; argument?: Source };
        checkSource(source ?? argument);
      },
      MemberExpression(node) {
        if (node.object.type !== "Identifier" || node.object.name !== "schema") return;
        if (node.property.type === "Identifier") checkName(node, "@repo/db", node.property.name);
      },
    };
  },
});
