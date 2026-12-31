import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { ROLE_USES } from "./role-uses.ts";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

// -----
// Every way code reaches a database role: opening a connection, changing the
// role or a setting on one, and calling what runs as elise_auth or
// elise_platform.
// -----
const ROLE_USE =
  /\b(?:withPlatform|createTenant|resetPassword|switchModuleOn|switchModuleOff|setSuperuser|listTenantModules|withAuth|onAuth|onConnection)\b(?:<[^<>]*>)?\(|\bset\s+(?:local\s+|session\s+)?(?:role|authorization)\b|\bset_config\b|\b(?:drizzle|neon|postgres)\(|\bnew\s+(?:Pool|Client|PGlite)\b|\bHYPERDRIVE\w*|\bDATABASE_URL\b|\bconnectionString\b/giu;

const sourceFiles = () =>
  ["apps", "packages"].flatMap((group) =>
    readdirSync(`${ROOT}${group}`)
      .filter((name) => !name.startsWith("oxlint-") && existsSync(`${ROOT}${group}/${name}/src`))
      .flatMap((name) =>
        readdirSync(`${ROOT}${group}/${name}/src`, { recursive: true, encoding: "utf8" })
          .filter((file) => /\.(?:ts|tsx|mts|mjs|js)$/u.test(file) && !file.includes("__tests__"))
          .map((file) => `${group}/${name}/src/${file}`),
      ),
  );

const usesByFile = () =>
  new Map(
    sourceFiles()
      .map((file) => [file, readFileSync(`${ROOT}${file}`, "utf8").match(ROLE_USE)?.length ?? 0] as const)
      .filter(([, uses]) => uses > 0),
  );

describe("database role uses", () => {
  it("are all on the reviewed list, each file exactly as often as listed", () => {
    const unreviewed = [...usesByFile()].filter(([file, uses]) => uses !== ROLE_USES.get(file)?.uses);
    expect(unreviewed).toEqual([]);
  });

  it("have no list entry for a file that stopped using one", () => {
    const used = usesByFile();
    expect([...ROLE_USES.keys()].filter((file) => !used.has(file))).toEqual([]);
  });
});
