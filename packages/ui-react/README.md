# @bible-atlas/ui-react

Private Vite + React 19 app for the Bible Atlas shadcn registry, built on
`@bible-atlas/bible-core`. The package scaffold is ready; passage components, tests,
the passage demo and registry distribution are planned in the remaining OpenSpec tasks.

The UI uses **radix-nova**, the React nova style, with the **stone** base colour,
**lucide** icons and the Geist variable font. It mirrors the
[Svelte registry](../ui-svelte/README.md). Tailwind 4 provides styling; upstream
popover and skeleton primitives live in `src/components/ui/`.

Setup used the exactly pinned **shadcn 4.24.1** CLI:

```sh
pnpm --filter @bible-atlas/ui-react exec shadcn init --template vite --base radix --preset nova --yes --no-monorepo
pnpm --filter @bible-atlas/ui-react exec shadcn add popover skeleton --yes
```

The CLI is installed locally at the manifest's exact version. The initial
`pnpm dlx shadcn@4.24.1` attempt could not write to the sandbox's external pnpm cache,
so setup used the installed CLI. The nova preset defaults to neutral; `components.json`
was changed to stone and the generated light/dark variables were replaced with the
upstream [stone palette](https://ui.shadcn.com/r/colors/stone.json). The unused generated
button and its `class-variance-authority` dependency were removed. The current CLI
generates `cn` from the `cn` package; `src/lib/utils.ts` re-exports it and primitives
import it through `@/lib/utils`.

From the workspace root:

```sh
pnpm --filter @bible-atlas/ui-react run dev
pnpm --filter @bible-atlas/ui-react run build
pnpm --filter @bible-atlas/ui-react run preview
pnpm --filter @bible-atlas/ui-react run typecheck
pnpm --filter @bible-atlas/ui-react run test
```

The build writes `dist/`, which is gitignored. Tests will be discovered under
`src/**/*.test.{ts,tsx}`; no tests are included in the scaffold yet. Root build,
typecheck and test commands discover this package through the pnpm workspace.
Root lint and format commands cover the package's source and configuration files.
