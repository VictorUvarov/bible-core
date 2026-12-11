import { defineConfig } from "vite-plus";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  resolve: {
    alias: [
      {
        find: "../test/act.ts",
        replacement: new URL("./test/act.preact.ts", import.meta.url).pathname,
      },
      { find: /^react\/jsx-runtime$/, replacement: "preact/jsx-runtime" },
      { find: /^react-dom\/server$/, replacement: "preact-render-to-string" },
      { find: /^react-dom\/client$/, replacement: "preact/compat/client" },
      { find: /^react-dom$/, replacement: "preact/compat" },
      { find: /^react$/, replacement: "preact/compat" },
    ],
  },
  test: { include: ["src/offset-contract.test.tsx"], environment: "happy-dom" },
});
