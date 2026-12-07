## 1. Package scaffold

- [x] 1.1 Create `packages/ui-react` as a Vite + React 19 + TypeScript app named `@bible-atlas/ui-react`.
  - `private: true`, `type: module`, `engines` matching the root.
  - `@bible-atlas/bible-core` as `workspace:*`; `vite` as `catalog:`.
  - Scripts: `dev`, `build`, `preview`, `typecheck` (`tsc -p tsconfig.json --noEmit`) and `test` (`vp test --run`).
  - `vite.config.ts` built on `vite-plus` with `@vitejs/plugin-react`, `@tailwindcss/vite`, an `@` alias, and a test block for `src/**/*.test.{ts,tsx}`.

  Verify that `pnpm install` succeeds and `pnpm --filter @bible-atlas/ui-react run build` produces `dist/`.

- [x] 1.2 Set up shadcn:
  - Run `shadcn init` (pinned version). Use base colour `stone`, icon library `lucide`, and the nearest supported style to ui-svelte's `nova`. Record the style in the README.
  - Add `@/*` paths to tsconfig and `src/lib/utils.ts` with `cn`.
  - Add the upstream `popover` and `skeleton` into `src/components/ui/`.

  Verify that `pnpm --filter @bible-atlas/ui-react run typecheck` reports 0 errors.

- [x] 1.3 Pin every dependency to an exact version. Verify that `grep -E '"[\^~]' packages/ui-react/package.json` matches only `engines.node`.
- [x] 1.4 Remove leftover template files (template app code, unused assets, the default `public/vite.svg`). Add `dist` to the package `.gitignore`. Verify that `git status` shows only intended files under `packages/ui-react`.
- [x] 1.5 Make the root lint and format settings cover the package:
  - Fix `@stylistic` findings in the upstream primitives by adding blank lines, with no ignores.
  - Enable the Oxlint `react` plugin only if it passes without ignores.

  Verify that `pnpm run lint` and `pnpm run format:check` pass from the root.

## 2. Components

- [ ] 2.1 Write `src/registry/bible-text/types.ts`:
  - `BibleHighlight`, `BibleNote`, `BibleHeading`, `BibleSegment<T>` and `BibleInline<T>`.
  - `InlineOptions<T>` with `links`, `linkHref`, `highlightLabel`, `footnoteLabel`, `renderMark`, `renderNote` and `renderLink`.
  - `BibleInlinesProps<T>` with `content` and `red`.
  - `BibleFootnoteProps` with `label` and `children`.
  - `BibleTextProps<T>`, which extends `ComponentPropsWithoutRef<"article">` and adds `passage`, `highlights`, `idPrefix`, `verseHref`, `verseLabel`, `verseAriaLabel` and `renderHeading`.

  Also write the `index.ts` barrel. Verify that typecheck passes.

- [ ] 2.2 Write `bible-inlines.tsx` with no hooks:
  - Text and words-of-Jesus `span.wj`.
  - `em`, `span[data-char]` and `br`.
  - Entity links as `a[data-entity-link]` through `linkHref`, a `span` when `links` is false, or `renderLink`.
  - Notes through `renderNote`, or else `BibleFootnote` with the note content pre-rendered by a recursive `BibleInlines` that uses the same link options.
  - Decorated runs as `mark` with `data-hl-id`, `data-hl-ids`, `data-hl-color`, `aria-label`, and for note-bearing highlights `tabIndex={0}` and `aria-details`, or through `renderMark`.
  - Classes and defaults as in `bible-inlines.svelte`.

  Verify with the tests in 3.2.

- [ ] 2.3 Write `bible-footnote.tsx` as the only `"use client"` file:
  - The upstream popover with an icon-only lucide `MessageCircle` trigger.
  - `label` (default "Footnote") as `aria-label`.
  - Children inside the portaled content.
  - Trigger and content classes matching the Svelte version.

  Verify with the footnote test in 3.3.

- [ ] 2.4 Write `bible-text.tsx` with no hooks:
  - Call `decoratePassage` once per render.
  - Render every block kind: `h2` or `h3` by level, `p`, poetry `p[data-poetry][data-indent]` with `paddingInlineStart: "<indent>em"`, `br`, and `table > tbody > tr > td[colSpan]`.
  - Verse spans with `id` only on start segments, `data-verse`, `data-verses`, `data-offset` and `scroll-mt-24`.
  - The `data-verse-number` link with the `verseHref`, `verseLabel` and `verseAriaLabel` defaults.
  - A `{" "}` separator outside the spans.
  - `lang` and `dir` passed to headings, paragraphs and tables.
  - `renderHeading`, `className` merged with `cn`, and the remaining article props spread.

  Verify with the tests in 3.2.

- [ ] 2.5 Write `bible-text-skeleton.tsx`:
  - The same fixed width table as the Svelte version.
  - `aria-busy="true"`, `aria-live="polite"`, `aria-label={label}`.
  - An optional `sr-only` `srLabel`.
  - The upstream `Skeleton`.

  Verify that two `renderToString` calls produce identical HTML.

## 3. Tests

- [ ] 3.1 Add `happy-dom` and a test helper that renders with `react-dom/server` `renderToString`, parses into a happy-dom `Window`, and collects verse text by walking text nodes in `span[data-verse]`, skipping `a[data-verse-number]` and footnote triggers. Verify that `pnpm --filter @bible-atlas/ui-react test` runs from the root and that root `pnpm test` includes it.
- [ ] 3.2 Port the cases from ui-svelte's `bible-text.test.ts` to `bible-text.test.tsx`, using the same invented `fromUsj` fixture:
  - unique IDs, with an ID only on start segments
  - bridge `data-verses`, label and accessible label
  - the `pv` prefix with `#vN` hrefs
  - the offset invariant against `verseText` for every verse, including a three-line poetry verse, a table cell, a note inside a highlight and overlapping highlights
  - a highlight crossing a line break that yields marks in two spans
  - `data-hl-ids` on overlaps
  - `links={false}` emitting no `a[data-entity-link]`
  - `linkHref` applied, including inside footnote content
  - custom labels
  - `renderMark` and `renderLink` overrides that keep the invariant
  - `dir="rtl"` on headings and paragraphs
  - no `pl-`, `ml-`, `left-` or physical-side styles

  Verify that all tests pass.

- [ ] 3.3 Add tests for:
  - single-verse `BibleInlines` with `red`
  - `BibleFootnote`: icon trigger, label, and no text in the trigger or verse span
  - a server-only render with function props that confirms no function reaches `BibleFootnote`, for example by asserting its props are only `label` and `children`
  - a client render in a happy-dom environment (`react-dom/client`) that checks the offset invariant without SSR comment nodes
  - skeleton hydration with no mismatch warnings

  Verify that they pass.

## 4. Demo

- [ ] 4.1 Add `src/demo/passage.ts` (copied invented-text USJ passage and highlights from ui-svelte) and the demo `App.tsx`. It shows highlighted text, links off, a `pv` parallel column, single-verse `BibleInlines` and the skeleton. Add the `:where()` global styles in `src/index.css`. Verify that `pnpm --filter @bible-atlas/ui-react run build` succeeds and the dev server renders the page with a working footnote popover.

## 5. Registry (GitHub source)

- [ ] 5.1 Write the root `registry.json`. Use the shadcn schema, name `bible-atlas`, and the homepage as in ui-svelte. Item file `path`s are relative to the repository root.
  - A `bible-text` item: the four `packages/ui-react/src/registry/bible-text/` files, `dependencies: ["lucide-react"]`, `registryDependencies: ["popover"]`, a `css` field with the ordered `:where()` rules, and `docs` covering the Bible Core Git install, pinning a tag or SHA, and the offset contract.
  - A `bible-text-skeleton` item: `registryDependencies: ["skeleton"]`.

  Add a root script `registry:validate` that runs the pinned `shadcn registry validate` against the local root, if the CLI accepts a local path. If it only accepts `owner/repo`, use a script that checks every item `path` exists and parses `registry.json` against the schema. Verify that it passes and fails when a path is broken.

- [ ] 5.2 Run `shadcn build` from the root into a scratch directory outside the repository. Inspect the output: the `@/components/ui/...` and `@/lib/utils` imports are left for alias rewriting, relative imports between item files are intact, and the `css` field is present. Don't commit the output.
- [ ] 5.3 Run a local trial install into a fresh Vite React app outside the workspace:
  - Run `shadcn init`.
  - Preinstall Bible Core from a locally packed archive.
  - Serve the scratch build on localhost.
  - Run `shadcn add --yes <text-url> <skeleton-url>`.

  Confirm that the files land under the configured aliases, that sibling imports resolve, that the global CSS contains the `:where()` rules in order, and that `tsc --noEmit` passes. If relative imports or `css` fail, apply the fallback from design decisions 3 and 7, then retry. Stop the server.

- [ ] 5.4 Ask the user before pushing the branch. Once it is pushed, install into a fresh app with `npx shadcn@<pinned> add VictorUvarov/bible-core/bible-text#<full-sha>` (and the skeleton) and repeat the 5.3 checks. Run `shadcn registry validate VictorUvarov/bible-core#<full-sha>`. Record the date, CLI version, SHA and target paths in the package README. If alias rewriting differs from the local trial, apply the fallback from the GitHub-source risk in the design and retry.

## 6. Documentation and verification

- [ ] 6.1 Write `packages/ui-react/README.md` covering:
  - purpose
  - a components and props table, with the snippet → render-prop mapping and the footnote API difference from Svelte
  - the DOM and offset contract, with a link to ui-svelte for the shared rules
  - RSC usage
  - build, demo and registry validation commands
  - installing from GitHub with `owner/repo/item#ref`, and pinning advice
  - the verified consumer installation

  Add the package to the root README packages table, `docs/architecture.md` (tree and package section) and `docs/development.md` (commands). Verify that the links resolve.

- [ ] 6.2 Run the full root sequence `pnpm run build && pnpm run typecheck && pnpm run format:check && pnpm run lint && pnpm test && pnpm run test:pack && pnpm run registry:validate` and confirm that every step exits 0 and that `test:pack` still covers only Bible Core.
