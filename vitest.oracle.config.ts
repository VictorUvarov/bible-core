import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    include: ["packages/bible-core/oracles/**/*.oracle.test.ts"],
    environment: "node",
  },
});
