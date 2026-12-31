import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const REFUSED = {
  "palette.tsx": 'export const a = <p className="text-red-500">x</p>;',
  "variant.tsx": 'export const a = <p className="hover:bg-slate-100/50">x</p>;',
  "arbitrary.tsx": 'export const a = <p className="bg-[#ff0000]">x</p>;',
  "hex.ts": 'export const a = "#fff";',
  "side.tsx": 'export const a = <p className="border-l-red-500">x</p>;',
  "offset.tsx": 'export const a = <p className="ring-offset-slate-200">x</p>;',
  "important-first.tsx": 'export const a = <p className="!text-red-500">x</p>;',
  "important-last.tsx": 'export const a = <p className="text-red-500!">x</p>;',
  "shadow.tsx": 'export const a = <p className="shadow-[0_0_0_1px_#000]">x</p>;',
  "template.ts": "export const a = (b: string) => `${b} border-zinc-200`;",
} satisfies Record<string, string>;

const ALLOWED = {
  "tokens.tsx": 'export const a = <p className="text-status-danger bg-card/60 text-status-neutral">x</p>;',
  "words.ts": 'export const a = "Order #12 is red";',
} satisfies Record<string, string>;

let workspace = "";

const lint = (file: string) =>
  spawnSync(join(ROOT, "node_modules/.bin/oxlint"), ["-c", join(workspace, "config.json"), join(workspace, file)], {
    encoding: "utf8",
  });

beforeAll(() => {
  workspace = mkdtempSync(join(tmpdir(), "raw-colors-"));
  const plugin = { name: "anti-slop", specifier: join(ROOT, "packages/oxlint-anti-slop/index.ts") };
  const config = {
    jsPlugins: [plugin],
    categories: { correctness: "off" },
    rules: { "anti-slop/no-raw-colors": "error" },
  };
  writeFileSync(join(workspace, "config.json"), JSON.stringify(config));
  for (const [file, code] of Object.entries({ ...REFUSED, ...ALLOWED })) {
    mkdirSync(dirname(join(workspace, file)), { recursive: true });
    writeFileSync(join(workspace, file), code);
  }
});

afterAll(() => rmSync(workspace, { recursive: true, force: true }));

describe("anti-slop/no-raw-colors", () => {
  it.each(Object.keys(REFUSED))("refuses %s", (file) => {
    const run = lint(file);
    expect(run.stdout).toContain("no-raw-colors");
    expect(run.status).toBe(1);
  });

  it.each(Object.keys(ALLOWED))("allows %s", (file) => {
    expect(lint(file).status).toBe(0);
  });
});
