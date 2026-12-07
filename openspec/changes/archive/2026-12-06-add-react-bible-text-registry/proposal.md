## Why

The Bible text components are only available to Svelte apps, through the shadcn-svelte registry in `packages/ui-svelte`. React apps that use Bible Core have to write their own passage renderer and re-derive the verse markup and offset rules that highlights and selection depend on. A React registry that follows the same DOM and offset contract lets React apps install the components with the shadcn CLI and store highlights that work in either framework.

## What Changes

- Add `packages/ui-react` (`@bible-atlas/ui-react`), a private workspace package: a Vite + React demo app that is also the source of a shadcn (React) registry. It depends on `@bible-atlas/bible-core` through `workspace:*` and pins every other dependency to an exact version.
- Add React versions of the four components: `BibleText`, `BibleInlines`, `BibleFootnote` and `BibleTextSkeleton`, with shared types. They render the same DOM as the Svelte components: verse spans, `data-*` attributes, IDs, highlight marks, entity links, words of Jesus and the offset invariant.
- Replace Svelte snippets with React render props (`renderHeading`, `renderMark`, `renderNote`, `renderLink`). Everything a host can configure in Svelte (labels, link transform, verse hrefs, `idPrefix`, `lang` and `dir`) can be configured in React.
- Make the components usable from React Server Components: only the footnote popover is a client component, and only serialisable props cross into it.
- Ship the zero-specificity global styles (`.wj`, `.verses-dimmed`, `.verse-target`, `.verse-target-single`) through the registry item's CSS, because React has no component-scoped `<style>`.
- Distribute the components as a shadcn GitHub source registry ([docs](https://ui.shadcn.com/docs/registry/github.md)). Add a `registry.json` at the repository root, with `bible-text` and `bible-text-skeleton` items whose file paths point into `packages/ui-react`. The items depend on the upstream shadcn `popover` and `skeleton` and on `lucide-react`. Consumers install with `npx shadcn add VictorUvarov/bible-core/bible-text#<tag-or-sha>`. The repository is public, so no auth is needed. No registry server, hosting or committed generated JSON is involved.
- Add SSR tests (`react-dom/server` plus happy-dom) for the markup contract, the offset invariant, highlights, link toggling, ID prefixes and the skeleton.
- Wire the package into the root `build`, `typecheck`, `lint`, `format:check` and `test` commands, and document it in its README, the root README, `docs/architecture.md` and `docs/development.md`.

## Capabilities

### New Capabilities

- `bible-text-registry-react`: copy-in React components, distributed as a shadcn registry, that render Bible Core passages with the same DOM and offset contract as `bible-text-registry`.

### Modified Capabilities

_None._ The Svelte registry and workspace requirements do not change. The new package only joins the existing root commands.

## Impact

- New code: `packages/ui-react/` (components, primitives, demo, tests, `registry.json`, `components.json`, configs, README).
- Dependencies: React, React DOM, Vite React plugin, Tailwind 4, the `shadcn` CLI, Radix popover (through the upstream primitive), `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge` and `happy-dom`. All pinned exactly in the new package. Nothing is added to Bible Core.
- Root: a new `registry.json`, read by the shadcn CLI from GitHub at the ref the consumer pins, and `pnpm-lock.yaml`. Possibly the root `vite.config.ts` lint and format settings, if `.tsx` needs a React lint plugin or ignore patterns for build output.
- Docs: root README packages table, `docs/architecture.md`, `docs/development.md`.
- Release tooling: none. `test:pack`, `test:git` and `release:tree` stay specific to Bible Core.
