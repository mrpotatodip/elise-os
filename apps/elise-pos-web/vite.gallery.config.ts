import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// -----
// The gallery of terminal screens, apart from the app: no Worker, no API and no
// route in the build. The tests' PIN verifier needs Node, so it is swapped out.
// -----
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: { "./fake-verifier.ts": fileURLToPath(new URL("gallery/fake-verifier.ts", import.meta.url)) },
  },
  plugins: [tailwindcss(), viteReact()],
});
