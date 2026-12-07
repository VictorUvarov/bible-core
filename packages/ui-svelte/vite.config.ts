import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-auto";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // happy-dom files need Svelte's client entry; node SSR tests keep server resolution.
  // Gated on VITEST because this list replaces Vite's default client conditions for dev and build.
  ...(process.env.VITEST
    ? { environments: { client: { resolve: { conditions: ["browser"] } } } }
    : {}),
  test: { environment: "node", include: ["src/**/*.test.ts"] },
  plugins: [
    tailwindcss(),
    sveltekit({
      alias: { $lib: "src/lib" },
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },
      adapter: adapter(),
    }),
  ],
});
