import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      {
        find: "@/components/passage",
        replacement: fileURLToPath(new URL("../bible-text/src/passage.tsx", import.meta.url)),
      },
      {
        find: "@/components/inlines",
        replacement: fileURLToPath(new URL("../bible-text/src/inlines.tsx", import.meta.url)),
      },
      {
        find: "@/components/types",
        replacement: fileURLToPath(new URL("../bible-text/src/types.ts", import.meta.url)),
      },
      { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
    ],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
