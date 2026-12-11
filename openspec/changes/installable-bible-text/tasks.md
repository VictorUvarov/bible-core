## 1. Core: presentation space

- [x] 1.1 Add `{ kind: "space" }` to `InlineTree` and treat it as zero-width in `inlineText`, `decorate`/`decoratePassage` and `validatePassage`. Verify with `passage.test.ts` cases for the three passage-model scenarios (`onlySon`, offsets 4–7 decorate `Son`, checker accepts, no-space passages unchanged).
- [x] 1.2 Add `noteSpacing: "presentation"` to `fromFreeUseBible`: spaces after notes (existing rule) and at formatting boundaries (D2) are emitted as `space` inlines. Verify with `freeUseBible.test.ts` cases for John 3:16, John 3:3, Psalm 23:1 and the unknown-policy error. Existing `restore` and `literal` tests must pass unchanged.
- [x] 1.3 Add one test asserting that, for every bundled Free Use Bible fixture under presentation spacing, each verse's text equals the raw concatenation of its string and `.text` parts. Verify it passes and fails if the policy emits text spaces.
- [x] 1.4 Document the `space` kind and the presentation policy in `docs/passage-model.md`, `docs/adapters.md` and `docs/API.md`. Verify that the docs examples type-check and `pnpm --filter @bible-atlas/bible-core test:pack` passes.

## 2. Installable package

- [x] 2.1 Create `packages/bible-text` (`@bible-atlas/bible-text`, MIT, exact pins): a `tsc` ESM and `.d.ts` build with `jsx: "react-jsx"`, `exports` for `"."` and `"./styles.css"`, and peers `react >=18` and `@bible-atlas/bible-core`. Verify that `pnpm --filter @bible-atlas/bible-text build` emits `dist/index.js`, `dist/index.d.ts` and `styles.css`.
- [x] 2.2 Move `bible-text.tsx`, `bible-inlines.tsx` and `types.ts` from `ui-react` into `src/passage.tsx`, `src/inlines.tsx` and `src/types.ts`. Replace `cn` and Tailwind with plain `bible-*` classes, render `space` as `span[data-bible-space]`, wrap every note in `span[data-bible-note]`, and add the default `popovertarget` footnote with deterministic IDs (D6). Move the existing SSR and client tests with the files. Verify they pass in the new package, and that `grep` finds no `@/`, `radix`, `lucide` or `cn` imports in `src/`.
- [x] 2.3 Add `segmentProps` (with protected contract attributes and merged class and style), `renderVerseNumber` (wrapped in `[data-verse-number]`) and a delegated `onVerseClick` that skips notes, links and verse numbers. Verify with tests for the "Host attempts to override", "Host verse state" and "Click on a footnote" scenarios.
- [x] 2.4 Render `space` inlines as `span[data-bible-space]` in the Svelte `bible-inlines.svelte`. Verify with a Svelte test that the collected text equals `verseText` for a verse containing a space.
- [x] 2.5 Write `styles.css` with `:where()` rules and custom properties for words of Jesus, the verse number and poetry indent. Verify with a test that a single-class host rule overrides the verse-number color.

## 3. Contract and Preact verification

- [x] 3.1 Add one offset-contract helper and test that renders the BSB John 3 and Psalm 23 fixtures (presentation spacing, a highlight starting at `Son`, a host note renderer that returns text). Check every segment's collected text against `inlineText`, every verse against `verseText`, and `data-offset` against Core. Verify under React SSR and a happy-dom mount.
- [x] 3.2 Run the same test under Preact (`react` aliased to `preact/compat`, `react/jsx-runtime` to `preact/jsx-runtime`) with `preact-render-to-string` and a mounted click that calls `onVerseClick`. Also assert the `popovertarget` attribute. Verify that the test passes and React and Preact segment attributes are identical.
- [x] 3.3 Add `packages/bible-text/examples/preact-chapter.tsx`: a decorated chapter, a footnote and a verse-click callback, type-checked with `paths` mapping `react` to `preact/compat`. Verify through the package `typecheck` script.

## 4. Registry wrapper

- [x] 4.1 Point `registry.json`'s `bible-text` files at `packages/bible-text/src/{passage.tsx,inlines.tsx,types.ts}`, plus `ui-react` `bible-footnote.tsx` (Popover) and a new wrapper `bible-text.tsx` that passes `renderNote` and the Tailwind classes. Update the item docs. Verify with `pnpm registry:validate` and the existing `ui-react` tests (popover footnote, server render, link toggle).
- [x] 4.2 Verify that a shadcn install in a scratch app keeps the `@/components/bible-text` import path and type-checks, using the existing local-trial procedure in `packages/ui-react/README.md`.

## 5. Trial artifact and docs

- [ ] 5.1 Add a root `pack:trial` script that builds and packs Core and Bible Text into a gitignored `.trial/`. Verify by installing both tarballs into a fresh pnpm project in the scratch directory, with Core pinned by override, and rendering the example chapter.
- [ ] 5.2 Write `packages/bible-text/README.md`: install and import commands, required and optional styles, props, and the DOM and offset contract with a worked example that maps a DOM position to a verse offset. Verify that its TypeScript examples type-check.
- [ ] 5.3 Add a "Trying one chapter" section to `docs/integrations/seed-bible.md`. It covers:
  - exact Seed install steps (tarball `file:` dependency and Core override);
  - the adapter call (`noteSpacing: "presentation"`);
  - the Seed functions a trial replaces (`splitVerseIntoSegments`, `reorderFootnoteBeforeLineBreak`, `getPoemIndentLevel`, `isLineBreakPart`, `isFootnotePart`, `getInlineText`, `getVersePlainText`, `renderInlineContent`, the verse-node and entry loop of `renderChapterContent`);
  - the remaining Seed work (selectors to `[data-verse]`, roving tabindex on start segments, ribbon grouping by `data-highlight-key`, `FootnoteButton` as `renderNote`, flare and annotation `renderVerseNumber`);
  - the known differences listed in design.md Risks.

  Verify that the docs example check passes.

## 6. Final verification and report

- [ ] 6.1 Run root `build`, `typecheck`, `lint`, `format:check`, `test`, `test:pack` and `registry:validate`, plus `openspec validate installable-bible-text --strict`. Verify that all pass, and report any failure with its output.
- [ ] 6.2 Report line counts from `git diff --stat` and `wc`:
  - Core production lines added;
  - package production lines, split into moved and new;
  - registry wrapper lines;
  - the estimate of removable Seed lines from `BibleReader.tsx` (lines 383–1609) and of the Seed adapter lines (callbacks and ribbon grouping);
  - Seed's net reduction, stated separately from the net change in total maintenance across both repositories.
