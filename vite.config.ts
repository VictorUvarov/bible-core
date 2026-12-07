import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    ignorePatterns: ["dist/**", "**/dist/**"],
    jsPlugins: ["@stylistic/eslint-plugin"],
    rules: {
      "@stylistic/padding-line-between-statements": [
        "error",
        {
          blankLine: "always",
          prev: "*",
          next: [
            "multiline-block-like",
            "multiline-const",
            "multiline-expression",
            "return",
            "throw",
          ],
        },
        {
          blankLine: "always",
          prev: ["multiline-block-like", "multiline-const", "multiline-expression"],
          next: "*",
        },
        { blankLine: "always", prev: "import", next: "*" },
        { blankLine: "any", prev: "import", next: "import" },
      ],
    },
  },
  test: {
    include: ["**/src/**/*.test.ts"],
    environment: "node",
  },
});
