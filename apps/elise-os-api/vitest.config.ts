import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "#/": `${resolve(import.meta.dirname, "src")}/` },
  },
  // -----
  // Each file's beforeAll applies every migration to its own pglite, which
  // passes the 10 s default on a loaded machine.
  // -----
  test: { hookTimeout: 60_000 },
});
