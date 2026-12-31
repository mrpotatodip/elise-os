import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type OxlintOverride } from "oxlint";

type Manifest = { name: string; dependencies?: Record<string, string> };

const FORBID_DEEP_IMPORT = {
  group: ["@repo/*/*", "@repo/*/**"],
  message:
    "Import a package from its name only (`@repo/core`), never a file inside it. What a package does not export, others cannot use (core-and-modules 2.2).",
};

// -----
// The core and every module are the folders under packages/ that are not lint
// plugins. Each may import only the @repo packages its package.json lists, so the
// dependency direction lives in one place: the core lists none, the POS lists the
// core, and golf lists the core and the POS (core-and-modules 2.1).
// `packages/web` is the web apps' own shared code, and takes their rules.
// -----
const DOMAIN_PACKAGES = readdirSync(new URL("packages", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("oxlint-") && entry.name !== "web")
  .map((entry) => entry.name);

const domainOverride = (folder: string): OxlintOverride => {
  const manifest: Manifest = JSON.parse(
    readFileSync(new URL(`packages/${folder}/package.json`, import.meta.url), "utf8"),
  );
  const allowed = Object.keys(manifest.dependencies ?? {}).filter((name) => name.startsWith("@repo/"));
  const listed = allowed.length
    ? allowed.map((name) => `\`${name}\``).join(", ")
    : "none, so it imports no other package";
  return {
    files: [`packages/${folder}/**`],
    rules: {
      "domain/no-float-money": "error",
      "domain/no-ambient-time-or-randomness": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@repo/*", ...allowed.map((name) => `!${name}`)],
              message: `${manifest.name} imports only the @repo packages its package.json lists: ${listed}. It imports its own files by relative path (core-and-modules 2.1).`,
            },
            FORBID_DEEP_IMPORT,
          ],
        },
      ],
    },
  };
};

// -----
// The module boundary (core-and-modules 2.6). The modules are the packages
// `@repo/modules` lists, and each needs what its own package.json lists, so a new
// module needs no new rule. A module's code is its package, its `<name>/` folder
// in contracts and db, and its `modules/<name>/` folder in an app. Code outside
// them is shared and belongs with the POS.
// -----
const repoDependencies = (folder: string) => {
  const manifest: Manifest = JSON.parse(
    readFileSync(new URL(`packages/${folder}/package.json`, import.meta.url), "utf8"),
  );
  return Object.keys(manifest.dependencies ?? {})
    .filter((name) => name.startsWith("@repo/") && name !== "@repo/core")
    .map((name) => name.slice("@repo/".length));
};

const MODULE_NAMES = repoDependencies("modules");

const neededBy = (name: string): string[] =>
  repoDependencies(name)
    .filter((need) => MODULE_NAMES.includes(need))
    .flatMap((need) => [need, ...neededBy(need)]);

const EXPORT_DECLARATION = /^export\s+(?:declare\s+)?(?:async\s+)?(?:const|let|function|type|class|enum)\s+([\w$]+)/gm;
const EXPORT_LIST = /^export\s+(?:type\s+)?\{([^}]*)\}/gm;

const exportedNames = (source: string) => [
  ...[...source.matchAll(EXPORT_DECLARATION)].map((match) => match[1]),
  ...[...source.matchAll(EXPORT_LIST)].flatMap((match) =>
    match[1]
      .split(",")
      .map((name) => name.trim().split(" ").at(-1) ?? "")
      .filter(Boolean),
  ),
];

// -----
// The names a shared package's barrel takes from each module's folder, so an
// import of one by name is refused like an import of the file.
// -----
const barrelNames = (folder: string) =>
  Object.fromEntries(
    MODULE_NAMES.flatMap((name) => {
      const source = new URL(`packages/${folder}/src/${name}/`, import.meta.url);
      if (!existsSync(source)) return [];
      return readdirSync(source, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts"))
        .flatMap((file) => exportedNames(readFileSync(new URL(file, source), "utf8")))
        .map((exported) => [exported, name]);
    }),
  );

const BOUNDARY = {
  root: fileURLToPath(new URL(".", import.meta.url)),
  modules: Object.fromEntries(MODULE_NAMES.map((name) => [name, neededBy(name)])),
  base: "pos",
  exported: { "@repo/contracts": barrelNames("contracts"), "@repo/db": barrelNames("db") },
};

const MODULE_BOUNDARY_OVERRIDES: OxlintOverride[] = [
  // -----
  // The wiring files, where modules join shared code (ADR 0036).
  // -----
  {
    files: [
      "apps/*/src/wiring.ts",
      "packages/contracts/src/wiring/**",
      "packages/db/src/module-wiring.ts",
      "packages/modules/src/index.ts",
    ],
    rules: { "domain/module-boundary": "off" },
  },
  {
    files: ["packages/contracts/src/index.ts", "packages/db/src/index.ts", "packages/db/src/schema/index.ts"],
    rules: { "domain/module-boundary": ["error", { ...BOUNDARY, allow: "reexports" }] },
  },
  // -----
  // The router builds its routes from files, so a module's screen is a route
  // file of the app. It imports the module from its barrel only.
  // -----
  {
    files: ["apps/*/src/routes/**"],
    rules: { "domain/module-boundary": ["error", { ...BOUNDARY, allow: "screens" }] },
  },
];

// -----
// The web app (React 8.1). An effect hook is refused at the import; a file that
// really syncs with something outside React gets an override here with the reason.
// -----
const WEB_APP_OVERRIDES: OxlintOverride[] = [
  {
    files: ["apps/elise-os-web/src/**", "apps/elise-pos-web/src/**", "packages/web/src/**"],
    plugins: ["typescript", "unicorn", "oxc", "vitest", "promise", "node", "import", "react", "jsx-a11y"],
    rules: {
      "react/react-in-jsx-scope": "off",
      "import/no-default-export": "error",
      // -----
      // Colors come from the theme's tokens (React 7.3).
      // -----
      "anti-slop/no-raw-colors": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "hono/client", message: "No Hono RPC client: call the API through `apiClient` (React 3.1)." },
            {
              name: "react",
              importNames: ["useEffect", "useLayoutEffect", "useInsertionEffect"],
              message: "No effect hooks (React 6.1).",
            },
          ],
          patterns: [FORBID_DEEP_IMPORT],
        },
      ],
    },
  },
  // -----
  // The browser's own chrome takes `theme-color` from a meta tag, which no CSS
  // token reaches.
  // -----
  { files: ["apps/*/src/routes/__root.tsx"], rules: { "anti-slop/no-raw-colors": "off" } },
  // -----
  // Syncs with React Query's `onlineManager`: the network returning (React 6.2).
  // -----
  {
    files: ["apps/elise-pos-web/src/modules/terminal/hooks/use-send-on-reconnect.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [FORBID_DEEP_IMPORT] }] },
  },
  // -----
  // `interface Register` is how TanStack Router's types are extended.
  // -----
  { files: ["apps/*/src/router.tsx"], rules: { "typescript/consistent-type-definitions": "off" } },
];

export default defineConfig({
  ignorePatterns: [
    "packages/oxlint-*/**",
    "**/node_modules/**",
    "**/dist/**",
    "**/*.gen.ts",
    "**/worker-configuration.d.ts",
  ],
  plugins: ["typescript", "unicorn", "oxc", "vitest", "promise", "node"],
  categories: {
    correctness: "error",
    suspicious: "error",
  },
  jsPlugins: [
    { name: "anti-slop", specifier: "./packages/oxlint-anti-slop/index.ts" },
    { name: "anti-slop-effect", specifier: "./packages/oxlint-effect/index.ts" },
    { name: "domain", specifier: "./packages/oxlint-domain/index.ts" },
  ],
  rules: {
    "anti-slop/no-chained-type-assertions": "error",
    "anti-slop/no-conditional-empty-object-spread": "error",
    "anti-slop/no-known-value-widening": "error",
    "anti-slop/no-module-mocking": "error",
    "anti-slop/no-object-parameters": "error",
    "anti-slop/no-reflect-apply": "error",
    "anti-slop/no-reflect-get": "error",
    "anti-slop/no-runtime-typeof": "error",
    "anti-slop/no-shape-in-symbol-names": "error",
    "anti-slop/no-unknown-parameters": "error",
    "anti-slop/no-unknown-returns": "error",
    "anti-slop/no-unknown-type-aliases": "error",
    "anti-slop/no-unlisted-comments": "error",
    "anti-slop/no-unsafe-dictionary-type": "error",
    "anti-slop/no-widen-then-assert": "error",
    "anti-slop/require-safety-comment-for-type-assertion": "error",
    "anti-slop-effect/no-effect-catch-all": "error",
    "anti-slop-effect/no-effect-run-outside-runner": "error",
    "anti-slop-effect/no-throw-in-effect-gen": "error",
    "anti-slop-effect/require-try-promise-catch": "error",
    "anti-slop-effect/require-return-yield-error": "error",
    "anti-slop-effect/require-tagged-error-name": "error",
    "typescript/consistent-type-definitions": ["error", "type"],
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "error",
    eqeqeq: "error",
    "no-console": "error",
    "no-var": "error",
    "prefer-const": "error",
    "node/no-process-env": "error",
    "no-restricted-imports": ["error", { patterns: [FORBID_DEEP_IMPORT] }],
    "no-underscore-dangle": ["error", { allow: ["_tag"] }],
    "domain/module-boundary": ["error", BOUNDARY],
  },
  overrides: [
    ...DOMAIN_PACKAGES.map(domainOverride),
    ...WEB_APP_OVERRIDES,
    ...MODULE_BOUNDARY_OVERRIDES,
    // -----
    // A module's handlers and queries return effects and never run one
    // (Effect 4).
    // -----
    {
      files: ["apps/*/src/modules/**/handlers/**", "apps/*/src/modules/**/queries/**"],
      rules: {
        "anti-slop-effect/no-async-in-effect-layers": "error",
        "anti-slop-effect/no-run-effect-in-effect-layers": "error",
        "anti-slop-effect/require-effect-return-type": "error",
      },
    },
    // -----
    // The shared runner is the one file that runs an effect (Effect 3.1).
    // -----
    {
      files: ["apps/elise-os-api/src/lib/effect-runner.ts"],
      rules: { "anti-slop-effect/no-effect-run-outside-runner": "off" },
    },
    // -----
    // A script run by hand has no env module: it parses its own environment
    // once, with a schema (General 1.5).
    // -----
    {
      files: ["apps/elise-os-api/src/cli/**"],
      rules: { "node/no-process-env": "off" },
    },
    {
      files: ["**/__tests__/**"],
      rules: {
        "anti-slop/no-raw-colors": "off",
        "domain/module-boundary": "off",
        "domain/no-float-money": "off",
        "domain/no-ambient-time-or-randomness": "off",
        "anti-slop-effect/no-effect-catch-all": "off",
        "anti-slop-effect/no-effect-run-outside-runner": "off",
        "anti-slop-effect/no-throw-in-effect-gen": "off",
        "anti-slop-effect/require-try-promise-catch": "off",
        "vitest/expect-expect": "error",
        "vitest/no-conditional-expect": "error",
        "vitest/no-disabled-tests": "error",
        "vitest/no-focused-tests": "error",
        "vitest/no-identical-title": "error",
        "vitest/no-restricted-matchers": [
          "error",
          {
            toMatchSnapshot: "No snapshot tests (General 3.1).",
            toMatchInlineSnapshot: "No snapshot tests (General 3.1).",
          },
        ],
      },
    },
  ],
});
