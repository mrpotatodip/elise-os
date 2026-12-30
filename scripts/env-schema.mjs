#!/usr/bin/env node
// node scripts/env-schema.mjs check <projectDir>
// Checks a project's local env values against its `.env.schema` (varlock). Silent on success.
// A Worker's values are its `wrangler.jsonc` `vars` with `.dev.vars` on top; a variable set in
// the shell wins over both.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const jsonc = (text) =>
  JSON.parse(
    text
      .replace(/("(?:\\.|[^"\\])*")|\/\/.*$|\/\*[\s\S]*?\*\//gm, (_, string) => string ?? "")
      .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, string) => string ?? ""),
  );

export const schemaKeys = (projectDir) =>
  [...fs.readFileSync(path.join(projectDir, ".env.schema"), "utf8").matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map(
    (match) => match[1],
  );

const readEnvFile = (file) => (fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {});

const localValues = (projectDir) => {
  const wrangler = path.join(projectDir, "wrangler.jsonc");
  if (!fs.existsSync(wrangler)) return readEnvFile(path.join(projectDir, ".env"));
  const vars = jsonc(fs.readFileSync(wrangler, "utf8")).vars ?? {};
  return { ...vars, ...readEnvFile(path.join(projectDir, ".dev.vars")) };
};

export const checkValues = (projectDir, values) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "env-schema-"));
  try {
    fs.copyFileSync(path.join(projectDir, ".env.schema"), path.join(tmp, ".env.schema"));
    const result = spawnSync(path.join(repoRoot, "node_modules/.bin/varlock"), ["load", "--path", `${tmp}/`], {
      encoding: "utf8",
      env: { PATH: process.env.PATH, ...values, VARLOCK_TELEMETRY_DISABLED: "true" },
    });
    return {
      ok: result.status === 0,
      output: `${result.error?.message ?? ""}${result.stdout ?? ""}${result.stderr ?? ""}`,
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, dir] = process.argv.slice(2);
  if (command !== "check" || !dir) {
    console.error("usage: node scripts/env-schema.mjs check <projectDir>");
    process.exit(2);
  }
  const values = localValues(dir);
  for (const key of schemaKeys(dir)) if (key in process.env) values[key] = process.env[key];
  const result = checkValues(dir, values);
  if (!result.ok) {
    console.error(`env-schema: ${dir} is invalid`);
    console.error(result.output);
    process.exit(1);
  }
}
