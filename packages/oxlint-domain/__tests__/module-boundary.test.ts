import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// -----
// The repo's own lint config, run on a small copy of the workspace that has a
// third module, `fake`. No rule names it (ADR 0036).
// -----
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const manifest = (name: string, needs: readonly string[] = []) =>
  JSON.stringify({ name, dependencies: Object.fromEntries(needs.map((need) => [need, "workspace:*"])) });

const FILES = {
  "packages/core/package.json": manifest("@repo/core"),
  "packages/pos/package.json": manifest("@repo/pos", ["@repo/core"]),
  "packages/golf/package.json": manifest("@repo/golf", ["@repo/core", "@repo/pos"]),
  "packages/fake/package.json": manifest("@repo/fake", ["@repo/core", "@repo/pos"]),
  "packages/modules/package.json": manifest("@repo/modules", ["@repo/core", "@repo/pos", "@repo/golf", "@repo/fake"]),
  "packages/contracts/package.json": manifest("@repo/contracts"),
  "packages/db/package.json": manifest("@repo/db", ["@repo/core", "@repo/golf", "@repo/pos", "@repo/modules"]),
  "packages/contracts/src/golf/outlet.ts": "export const OutletSchema = 1;\n",
  "packages/db/src/golf/passports.ts": "export const openPassport = 1;\nexport type Passport = number;\n",
  "packages/db/src/golf/schema.ts": "export const golfRounds = 1;\n",
} satisfies Record<string, string>;

type Case = { readonly what: string; readonly file: string; readonly code: string };

const REFUSED: readonly Case[] = [
  {
    what: "shared contracts importing a module's folder",
    file: "packages/contracts/src/order/dto.ts",
    code: 'import { OutletSchema } from "../golf/outlet.ts";',
  },
  {
    what: "shared database code importing a module's folder",
    file: "packages/db/src/orders.ts",
    code: 'import type { Passport } from "./golf/passports.ts";',
  },
  {
    what: "shared database code importing a module's package",
    file: "packages/db/src/price-lists.ts",
    code: 'import { thing } from "@repo/golf";',
  },
  {
    what: "a POS route importing a higher module",
    file: "apps/elise-pos-api/src/modules/orders/handlers/a.ts",
    code: 'import { thing } from "#/modules/golf/handlers";',
  },
  {
    what: "a POS route importing a module's database query from the barrel",
    file: "apps/elise-pos-api/src/modules/orders/handlers/b.ts",
    code: 'import { openPassport } from "@repo/db";',
  },
  {
    what: "a POS route importing a module's contract from the barrel",
    file: "apps/elise-pos-api/src/modules/orders/handlers/c.ts",
    code: 'import { OutletSchema } from "@repo/contracts";',
  },
  {
    what: "a POS route reading a module's table",
    file: "apps/elise-pos-api/src/modules/orders/handlers/d.ts",
    code: 'import { schema } from "@repo/db";\nexport const table = schema.golfRounds;',
  },
  {
    what: "a whole barrel taken by name, which hides what is used",
    file: "apps/elise-pos-api/src/lib/e.ts",
    code: 'import * as db from "@repo/db";',
  },
  {
    what: "the terminal importing a module by a relative path",
    file: "apps/elise-os-web/src/modules/terminal/utils/a.ts",
    code: 'export * from "../../golf/index.ts";',
  },
  {
    what: "a shared web file importing a module late",
    file: "apps/elise-os-web/src/lib/a.ts",
    code: 'export const load = () => import("#/modules/golf");',
  },
  {
    what: "a shared web file naming a module's type",
    file: "apps/elise-os-web/src/lib/b.ts",
    code: 'export type A = import("#/modules/golf").A;',
  },
  {
    what: "a module importing one it does not need",
    file: "apps/elise-os-web/src/modules/golf/utils/a.ts",
    code: 'import { thing } from "#/modules/fake";',
  },
  {
    what: "shared code importing a new module, with no new rule",
    file: "apps/elise-pos-api/src/modules/orders/handlers/f.ts",
    code: 'import { thing } from "#/modules/fake";',
  },
  {
    what: "a route file reaching inside a module",
    file: "apps/elise-os-web/src/routes/dashboard/a.tsx",
    code: 'import { thing } from "#/modules/golf/utils/golf-terminal";',
  },
  {
    what: "a barrel that imports, not only re-exports",
    file: "packages/db/src/index.ts",
    code: 'import { openPassport } from "./golf/passports.ts";',
  },
];

const ALLOWED: readonly Case[] = [
  {
    what: "a wiring file",
    file: "apps/elise-pos-api/src/wiring.ts",
    code: 'import { thing } from "#/modules/golf";',
  },
  {
    what: "the database's wiring file",
    file: "packages/db/src/module-wiring.ts",
    code: 'import { openPassport } from "./golf/passports.ts";',
  },
  {
    what: "the list of every module",
    file: "packages/modules/src/index.ts",
    code: 'import { thing } from "@repo/golf";',
  },
  {
    what: "a barrel re-exporting a module",
    file: "packages/db/src/schema/index.ts",
    code: 'export * from "../golf/schema.ts";',
  },
  {
    what: "a route file showing a module's screen",
    file: "apps/elise-os-web/src/routes/dashboard/b.tsx",
    code: 'import { thing } from "#/modules/golf";',
  },
  {
    what: "a module importing its own folder, a module it needs and shared code",
    file: "apps/elise-pos-api/src/modules/golf/handlers/a.ts",
    code: [
      'import { a } from "./b";',
      'import { b } from "#/modules/orders/handlers";',
      'import { c } from "@repo/pos";',
      'import { openPassport } from "@repo/db";',
    ].join("\n"),
  },
  {
    what: "shared code importing the POS",
    file: "packages/db/src/pos-unfinished.ts",
    code: 'import { thing } from "@repo/pos";',
  },
  {
    what: "a test",
    file: "apps/elise-pos-api/src/__tests__/a.ts",
    code: 'import { thing } from "#/modules/golf";',
  },
];

let copy = "";
let refused = new Map<string, number>();

const write = (file: string, text: string) => {
  mkdirSync(join(copy, dirname(file)), { recursive: true });
  writeFileSync(join(copy, file), text);
};

beforeAll(() => {
  copy = mkdtempSync(join(tmpdir(), "module-boundary-"));
  for (const [file, text] of Object.entries(FILES)) write(file, text);
  for (const { file, code } of [...REFUSED, ...ALLOWED]) write(file, `${code}\n`);
  copyFileSync(join(ROOT, "oxlint.config.ts"), join(copy, "oxlint.config.ts"));
  symlinkSync(join(ROOT, "node_modules"), join(copy, "node_modules"));
  for (const plugin of ["oxlint-anti-slop", "oxlint-effect", "oxlint-domain"]) {
    symlinkSync(join(ROOT, "packages", plugin), join(copy, "packages", plugin));
  }
  // A git hook sets GIT_DIR. With it, `git init` rewrites the config of the
  // repo being committed to (core.bare = true) and leaves the copy without one.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
  execFileSync("git", ["init", "--quiet", copy], { env });
  const run = spawnSync(join(ROOT, "node_modules/.bin/oxlint"), ["--format=json", "apps", "packages"], {
    cwd: copy,
    encoding: "utf8",
  });
  const report: { diagnostics: { code: string; filename: string }[] } = JSON.parse(run.stdout);
  refused = new Map();
  for (const { code, filename } of report.diagnostics) {
    if (code === "domain(module-boundary)") refused.set(filename, (refused.get(filename) ?? 0) + 1);
  }
}, 60_000);

afterAll(() => rmSync(copy, { recursive: true, force: true }));

describe("lint on the module boundary", () => {
  it.each(REFUSED)("refuses $what", ({ file }) => {
    expect(refused.get(file) ?? 0).toBeGreaterThan(0);
  });

  it.each(ALLOWED)("allows $what", ({ file }) => {
    expect(refused.get(file) ?? 0).toBe(0);
  });
});
