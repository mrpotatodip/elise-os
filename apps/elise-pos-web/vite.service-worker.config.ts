import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { defineConfig } from "vite";

const CLIENT = resolve(import.meta.dirname, "dist/client");
const WORKER = "sw.js";

// -----
// Runs after the app's build. It gives `sw.js` the list of files that build made,
// so the worker caches the whole app when it is installed. The version comes from
// the files' contents, which is what makes a browser take up a new worker.
// -----
const builtShell = () => {
  const paths = readdirSync(CLIENT, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith(".") && entry.name !== WORKER)
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();
  const hash = createHash("sha256");
  for (const path of paths) hash.update(path).update(readFileSync(path));
  return {
    version: hash.digest("hex").slice(0, 12),
    files: paths.map((path) => `/${relative(CLIENT, path)}`),
  };
};

export default defineConfig(() => ({
  publicDir: false,
  define: { SHELL_BUILD: JSON.stringify(builtShell()) },
  build: {
    outDir: CLIENT,
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, "src/service-worker/sw.ts"),
      formats: ["iife" as const],
      name: "eliseShell",
      fileName: () => WORKER,
    },
  },
}));
