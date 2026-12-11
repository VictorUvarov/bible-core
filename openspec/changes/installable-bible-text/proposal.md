## Why

Seed Bible wants to delete its own chapter renderer. That code is about 1,200 lines in `BibleReader.tsx`, covering segmentation, inline rendering and chapter rendering. Bible Core's `BibleText` cannot replace it today: the React renderer is copy-in shadcn source that depends on Tailwind, Radix, lucide and `@/lib/utils`, and has no installable build or Preact path. A previous Seed integration grew too large because compatibility adapters and fallback rendering cancelled out the code reduction. This change provides one installable renderer with a reliable offset contract, so Seed can try it on a single chapter without carrying its own copy.

Core's Free Use Bible adapter also has a gap that blocks Seed. Seed stores decoration offsets in raw source text, which has no spaces at note and words-of-Jesus boundaries ("only" + note + "Son", "Jesus replied," + "“Truly"), but Seed renders those spaces. Core can match the offsets (`noteSpacing: "literal"`) or render readable text (`"restore"`), not both. Spaces at words-of-Jesus boundaries are never restored in any mode, so `"replied,“Truly"` renders glued for current React and Svelte users too.

## What Changes

- **Core: presentation space inline.** Add a zero-width `{ kind: "space" }` inline. `inlineText`, `verseText` and `decorate` skip it, as they already skip notes and breaks. Renderers display it as a space. **BREAKING (type-level):** consumers that `switch` exhaustively over `Inline["kind"]` must handle the new kind. Passage data changes only when a source opts in.
- **Core: Free Use Bible presentation spacing.** Add `noteSpacing: "presentation"`. Spaces the adapter infers after notes and at formatting boundaries (where adjacent source text touches without whitespace) are emitted as `space` inlines. Verse text then equals the raw concatenation of source text parts, while rendered text stays readable. Existing `"restore"` and `"literal"` output is unchanged.
- **New installable package `@bible-atlas/bible-text`.** Built ESM with declarations, made from the existing React `BibleText`, `BibleInlines` and types. It has no Tailwind, Radix, lucide or `cn` dependency, ships an optional `styles.css` of zero-specificity defaults, and declares `react` and `@bible-atlas/bible-core` as peers. Preact is supported through `preact/compat` and verified by a test.
- **Small host-integration API.** New `renderVerseNumber`, `segmentProps` and `onVerseClick` props, plus the existing `renderNote`, `renderMark`, `renderLink` and `renderHeading`. Notes rendered by the host are always wrapped in `[data-bible-note]`, so they never enter offset text.
- **Documented DOM and offset contract.** This covers stable segment attributes, verse anchors, and the elements excluded from offset text (`[data-verse-number]`, `[data-bible-note]`, `[data-bible-space]`).
- **React registry becomes a thin wrapper.** The `bible-text` registry item imports the package and adds only the Radix Popover footnote and Tailwind presentation. The renderer source is no longer copied.
- **Svelte registry** renders the new `space` inline under the same contract. It otherwise stays copy-in.
- **Trial artifact and docs.** Packed tarballs (no release), a minimal Preact example with a decorated chapter, a footnote and a verse-click callback, and Seed trial instructions in `docs/integrations/seed-bible.md`. The docs list the renderer functions the trial can replace, the integration work that remains, and the known differences.

Out of scope: changes to Seed, a release or publication, keyboard and selection utilities, highlight ribbon geometry, and reader navigation, fetching, persistence, sessions or toolbars.

## Capabilities

### New Capabilities

- `bible-text-package`: the installable passage renderer, covering package shape, framework peers including Preact, host-integration props, the DOM and offset contract, default styles, and the trial artifact.

### Modified Capabilities

- `passage-model`: adds the zero-width `space` inline and its offset semantics.
- `source-adapters`: Free Use Bible `noteSpacing: "presentation"` and the format-boundary spacing it covers.
- `bible-text-registry-react`: the registry item depends on the package instead of carrying the renderer source, and the footnote and text-offset rules cover `space` and host-rendered notes.
- `bible-text-registry`: the Svelte renderer renders `space` inlines and excludes them from offset text.

## Impact

- **Code:** `packages/bible-core/src/passage.ts` and `src/adapters/freeUseBible.ts`; a new `packages/bible-text/`; `packages/ui-react/src/registry/bible-text/*`, which shrinks to a wrapper; `packages/ui-svelte/.../bible-inlines.svelte`; and `registry.json`.
- **API:** a new `Inline` kind (type-level breaking), a new adapter option value, and a new package with three new props.
- **Dependencies:** the new package peers on `react` and `@bible-atlas/bible-core`. Preact, `preact/compat` and `preact-render-to-string` are dev-only, for verification.
- **Distribution:** `pnpm pack` tarballs for the cross-repository trial. Git-release automation for the new package is deferred.
- **Seed (not modified here), estimated:**

  |                                                              | Lines              |
  | ------------------------------------------------------------ | ------------------ |
  | Removable renderer code                                      | about 550–600      |
  | Adapter code (render props, `segmentProps`, ribbon grouping) | about 150–200      |
  | Net in Seed                                                  | about −350 to −450 |
  | Net across both repositories                                 | about −200         |

  About 300 lines of Seed-specific logic (flares, highlight resolution, annotations, decoration filtering) move into callbacks rather than being deleted.
