## 1. Package scaffold

- [x] 1.1 Scaffold `packages/ui-svelte` (SvelteKit minimal, Tailwind 4, `@shadcn-svelte/registry` add-on), name it `@bible-atlas/ui-svelte`, depend on `@bible-atlas/bible-core` via `workspace:*`; verified `pnpm install` succeeds
- [x] 1.2 Add `components.json` matching bible-atlas, `$lib` tsconfig paths, upstream `popover` and `skeleton` primitives, `utils.ts` with `cn` and helper types; verified `pnpm run typecheck` reports 0 errors
- [x] 1.3 Pin every dependency to an exact version (`vite` as `catalog:`); verified `grep '"[\^~]' packages/ui-svelte/package.json` matches only `engines.node`
- [x] 1.4 Remove leftover template files (template example items in `registry.json`, unused assets, `README.md` if absent from the package docs plan) and add `static/r/` to the package `.gitignore`; verify `git status` shows only intended files under `packages/ui-svelte`
- [x] 1.5 Fix lint findings in the upstream primitives by adding blank lines (no ignore patterns, no whitespace-only lines); verify `pnpm run lint` passes from the root

## 2. Components

- [x] 2.1 Finish `types.ts` (`BibleHighlight`, note type, inline options, snippet prop types) and `index.ts` barrel exporting `BibleText`, `BibleInlines`, `BibleFootnote`, `BibleTextSkeleton` and the types; verify `pnpm run typecheck` in the package passes
- [x] 2.2 Finish `bible-inlines.svelte`: text, `em`, `char` with `data-char`, `wj` red state, `break`, links (`a[data-entity-link]` with `linkHref`, or a span when links are off), notes via `BibleFootnote`, decorated runs as `mark` with `data-hl-id`, `data-hl-ids`, `data-hl-color`, `aria-label`, `tabindex` and `aria-details`, plus `mark`, `note` and `link` snippet overrides; no whitespace text nodes; verify with tests in 3.2
- [x] 2.3 Finish `bible-footnote.svelte`: icon-only lucide `MessageCircle` trigger with a configurable `label` (default "Footnote"), portaled popover showing the note text or its rendered `content`; verify the trigger has no text nodes in the rendered HTML
- [x] 2.4 Finish `bible-text.svelte` against the spec: `decoratePassage` in `$derived`, every block kind, logical-property poetry indent, verse spans with `data-verse`, `data-verses`, `data-offset`, `id` only on start segments, `data-verse-number` link with `verseHref`, `verseLabel` and `verseAriaLabel` defaults, one `" "` separator outside spans, `lang`/`dir` on headings and paragraphs, `heading` snippet override, and `:where()` global styles ordered so `.verse-target` follows the dimming rule; verify with tests in 3.2
- [x] 2.5 Finish `bible-text-skeleton.svelte`: fixed widths matching ChapterSkeleton, `aria-busy="true"`, `aria-live="polite"`, `label` and `srLabel` props, upstream skeleton primitive; verify two SSR renders produce identical HTML

## 3. Tests

- [x] 3.1 Add the package `test` script and Vitest config (through `vite-plus`, SvelteKit plugin, node environment, `svelte/server` resolving), wired so the root `pnpm test` runs it; verify `pnpm --filter @bible-atlas/ui-svelte test` runs from the root
- [x] 3.2 Write `bible-text.test.ts` (SSR render, happy-dom parse) with an invented passage built through `fromUsj`. Cover:
  - unique IDs, with an ID only on start segments
  - bridge `data-verses` and its label
  - the `pv` prefix with `#vN` hrefs
  - the offset invariant against `verseText` for every verse, including a poetry verse over three lines, a table cell, a note inside a highlight and overlapping highlights
  - a highlight crossing a line break that yields marks in two spans
  - `data-hl-ids` on overlaps
  - `links={false}` emitting no `a[data-entity-link]`
  - `linkHref` applied
  - custom labels
  - no `pl-`, `ml-` or `left-` classes

  Verify all tests pass.

- [x] 3.3 Add a `BibleInlines` single-verse test and a footnote test (icon trigger, label, no text in the span); verify they pass

## 4. Demo and registry

- [x] 4.1 Add `src/lib/demo/passage.ts`, an invented-text USJ passage with a heading, a bridge, a poetry verse over three lines, words of Jesus, a link, a note, a table and a mid-verse paragraph break. Add a demo `src/routes/+page.svelte` showing highlighted text, links off, a `pv` parallel column, single-verse `BibleInlines` and the skeleton. Verify `pnpm --filter @bible-atlas/ui-svelte build` succeeds and the dev server renders the page.
- [x] 4.2 Rewrite `registry.json`:
  - name `bible-atlas`
  - `bible-text` item: files, `dependencies: ["@lucide/svelte"]`, `registryDependencies: ["popover"]`, and `docs` covering the Bible Core Git install, the alias note and the offset contract
  - `bible-text-skeleton` item with `registryDependencies: ["skeleton"]`

  Verify `pnpm run registry:build` writes `static/r/bible-text.json` and `static/r/bible-text-skeleton.json`.

- [x] 4.3 Inspect the built JSON. Confirm primitive and utility imports are expressed for alias rewriting and that relative imports between item files survive. Then install `bible-text` into a temporary SvelteKit app outside the workspace (serve `static/` locally, run `shadcn-svelte add <url>`) and run `svelte-check` there. Record the result and the target paths in the package README.

## 5. Documentation and verification

- [x] 5.1 Write `packages/ui-svelte/README.md` covering the purpose, components and props, the DOM and offset contract, building the registry, installing into an app, and the bible-atlas alias note. Add the package to the root README packages table, `docs/architecture.md` and `docs/development.md` (commands). Verify the links resolve.
- [x] 5.2 Run the full root sequence `pnpm run build && pnpm run typecheck && pnpm run format:check && pnpm run lint && pnpm test && pnpm run test:pack` and confirm every step exits 0. `test:pack` must still cover only Bible Core.
