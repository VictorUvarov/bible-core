## Context

See proposal.md for motivation. Current state that shapes the approach:

- **Core** (`packages/bible-core`) has no runtime dependencies and ships as a Git release tree. `decoratePassage` already gives each segment its UTF-16 `offset` in `verseText`. Notes and breaks are zero-width.
- **React renderer** (`packages/ui-react/src/registry/bible-text/`, about 380 lines) is shadcn copy-in source. It imports `cn` from `@/lib/utils`, uses Tailwind classes on the verse number, heading and links, and renders footnotes with Radix Popover and a lucide icon. Its package is a private Vite demo app with no library build.
- **Svelte renderer** is a parallel copy-in implementation. Its inline renderer is an `if` chain, so the compiler cannot force it to handle a new kind.
- **Seed** (Preact, `@preact/preset-vite`, which aliases `react` to `preact/compat`) renders chapters directly from Free Use Bible API data (`BibleReader.tsx`, lines 383–1609). What it needs from offsets, found by inspection:
  - Saved highlights are **whole-verse** (`verse: number | [start, end]`).
  - Native text selection is converted to **whole verses** by intersecting `.sb-verse[data-verse-number]`.
  - Character offsets exist only on **decorations** (`startIndex`, `endIndex`, `targetContent`), measured against `getVersePlainText`: raw string and `.text` parts joined with no separators, skipping notes, headings and breaks.
  - Rendering adds `" "` before every object text part after the first, and calls `trimEnd()` on text right before a footnote. Rendered text is therefore not offset text.

## Goals / Non-Goals

**Goals:**

- One renderer source, installable by Seed, with Preact verified by a test.
- An offset contract under which Core `verseText` equals Seed's `getVersePlainText` for Free Use Bible data, and rendering stays readable.
- Enough per-segment hooks for Seed to keep its existing selection, flare, annotation and highlight behavior during a trial.

**Non-Goals:**

- A DOM-point-to-offset helper. Seed never converts selections to character offsets, so it would delete no Seed code yet.
- Shared keyboard navigation, selection utilities or ribbon geometry. Seed's ribbon code depends on its run wrappers, and moving it would not shrink Seed during the first trial.
- Git-release automation for the new package. Tarballs are enough for the trial.
- Changing Svelte's distribution model.

## Decisions

### D1. Represent inferred spaces as a zero-width inline kind

Add `{ kind: "space" }` to `InlineTree`. `inlineText`, `decorate` and `decoratePassage` treat it like `note`: it is passed through, never split or annotated, and has zero width. `validatePassage` accepts it.

- **Rejected: a `presentation: boolean` flag on text leaves.** A renderer that ignored the flag would still output the space as counted text. That breaks offsets with no error.
- **Rejected: an `origin` enum on text leaves.** It has the same silent failure, because the type still matches.
- **Rejected: a measuring mode such as `verseText(p, v, { mode })`.** It creates two offset spaces, and stored offsets become ambiguous.
- **Why a kind:** TypeScript renderers with exhaustive `switch` statements stop compiling until they handle it. The Svelte `if` chain will not fail at compile time, so task 2.4 handles Svelte explicitly and its contract test covers it.

### D2. Make `noteSpacing: "presentation"` the Free Use Bible policy

In this mode the adapter emits `space` wherever it would infer a space:

1. after a note, under the existing `restore` rule;
2. at a **formatting boundary**: before a formatted (object) text part whose text touches the preceding verse text with no whitespace, unless that part starts a new poem line.

Rule 2 matches Seed's renderer, which adds a space before object text parts after the first. It never adds a space between two plain strings. `restore` and `literal` keep their current output exactly. `separatorProjection` is unchanged and stays independent.

- **Rejected: a single new `spacing` mode replacing `noteSpacing`.** The naming is cleaner, but it deprecates an option added in #17. It can be renamed later if the policy surface grows.

### D3. Create a new package at `packages/bible-text`, published as `@bible-atlas/bible-text`

The three existing React files (`bible-text.tsx`, `bible-inlines.tsx`, `types.ts`) are **moved**, not copied, into the package's `src/`:

- `cn` is replaced with string joins.
- Tailwind classes are replaced with plain `bible-*` class names.
- Radix and lucide are removed.

The package is built with `tsc` to ESM and `.d.ts`, using `jsx: "react-jsx"`. Its `exports` are `"."` and `"./styles.css"`. `peerDependencies` are `react >=18` and `@bible-atlas/bible-core`. The package uses no hooks, so it remains usable from React Server Components.

- **Rejected: adding `exports` to `ui-react`.** That package is a demo app with shadcn tooling dependencies, and mixing roles would make tarballs carry those dependencies.
- **Rejected: a framework-neutral `h` injection.** It would be new abstraction code with only Preact to justify it, and `preact/compat` already works.

### D4. Support Preact through `preact/compat`

Consumers alias `react`, `react-dom` and `react/jsx-runtime` to `preact/compat` and `preact/jsx-runtime`. `@preact/preset-vite` does this by default. Verification is a package test that runs the offset-contract check under those aliases with `preact-render-to-string` and a happy-dom mount. The Preact example type-checks with `paths` mapping `react` to `preact/compat`.

### D5. Keep the registry as copy-in, sourced from the package

`registry.json` `bible-text.files` point to `packages/bible-text/src/*` for the renderer, plus two registry-only files in `ui-react`:

- `bible-footnote.tsx`: Radix Popover.
- `bible-text.tsx`: a wrapper exporting `BibleText`, which passes the popover through `renderNote` and adds the Tailwind classes.

So the monorepo has one renderer source, shadcn consumers keep their import path (`@/components/bible-text`), and the registry does not depend on an unreleased npm package. To avoid name collisions, the package's file names are `passage.tsx`, `inlines.tsx`, `types.ts` and `index.ts`.

- **Rejected: a registry item that only lists the package as an npm dependency.** The package has no release, so existing registry consumers would break.

### D6. Default footnote without dependencies

The package's default note is a `button[data-footnote]` with `popovertarget` and a sibling `[popover]` element holding the note content, all inside `span[data-bible-note]`. It needs no JavaScript and is server-safe. IDs are deterministic: `{idPrefix}{verse}-n{index}`, where the index counts notes within the verse.

### D7. Wrap all host-rendered non-text content in excluded elements

The renderer always wraps:

- `renderNote` output in `span[data-bible-note]`;
- `renderVerseNumber` output in `span[data-verse-number]` (the default `a[data-verse-number]` keeps its current markup);
- `space` inlines as `span[data-bible-space]`, containing one U+0020.

Offset text is the segment's text nodes **minus** descendants of `[data-verse-number]`, `[data-bible-note]` and `[data-bible-space]`. Hosts cannot accidentally put characters into offset text.

### D8. Keep the host API small

| Prop                                | Purpose                                                                                                                                              | Seed use                                                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `segmentProps(segment)`             | Extra attributes on each segment span. `className` and `style` merge. `id`, `data-verse`, `data-verses` and `data-offset` cannot be overridden.      | `sb-verse` classes, selected state, decoration classes and styles, roving `tabIndex`, `role`, `data-highlight-*` |
| `renderVerseNumber(segment, label)` | Replaces the default number link.                                                                                                                    | `<sup>` with annotation and flare states                                                                         |
| `onVerseClick(target, event)`       | A single delegated handler on the article. `target` has `{ verse, verses, segment }`. Not called for clicks inside notes, links or the verse number. | Seed's `onVerseClick`                                                                                            |

The existing `renderNote`, `renderMark`, `renderLink`, `renderHeading` and `highlights` props stay unchanged. Toggles such as `showFootnotes` and `showHeadings` are host render props that return `null`; red lettering is CSS.

### D9. Trial distribution

A root script `pack:trial` builds Core and the package, then runs `pnpm pack` for both into the gitignored `.trial/`. Seed installs the package tarball with `file:` and pins Core with a pnpm override pointing at the Core tarball. Version bumps are deferred to the release.

## Risks / Trade-offs

- **Paragraph-first vs verse-first DOM.** In Core, a verse can span several `[data-verse]` spans. Seed's one-element-per-verse assumptions (click target, roving tabindex, arrow keys, selection, ribbon measurement) need selector changes. → List them in the trial docs as remaining Seed work. `segmentProps` receives `segment.start`, so only the start span gets the roving `tabIndex`.
- **Highlight runs across verses.** Seed's `display:contents` run wrapper cannot cross paragraph boundaries. → Seed's ribbon code groups by `data-highlight-key` set through `segmentProps`. This is Seed work outside this change.
- **Inline headings inside verses** become heading blocks. Seed shows an inline `<strong>`. → Documented as a visible difference.
- **Consecutive same-indent poem items.** Seed joins them on one line; Core starts a new line for each. → Not found in the bundled fixtures. Documented as unverified.
- **Trailing whitespace before notes.** Seed calls `trimEnd()` before a footnote; Core keeps the source text. → Documented. Note spacing belongs in the host's `renderNote`.
- **Preact and React typings.** The package's `.d.ts` references React types. → The example type-checks with `paths` mapping to `preact/compat`. Remaining friction is documented.
- **Native `popover` support.** In Preact, `popovertarget` may be set as a property rather than an attribute. → The Preact test asserts the attribute. Seed overrides `renderNote` anyway.
- **Type-level break.** The new `Inline` kind affects exhaustive switches downstream. → Core is 0.x. Call it out in the changelog at release.
- **Subtitle `heading.text` in presentation mode** excludes spaces, because it follows `inlineText`. → Renderers use `content` when present. Documented.
- **Bridge anchors.** Only the start verse gets an `id`, so `#v5` has no target inside a 4–5 bridge. → Unchanged. Hosts use `resolveVerse`. Seed's Free Use Bible data has no bridges.

## Migration Plan

- shadcn consumers: re-running `shadcn add` at the new ref replaces the files. The import path and props are unchanged; the new props are optional.
- Seed trial: install tarballs on a throwaway branch, as described in `docs/integrations/seed-bible.md`. Rollback is reverting that branch.
- Release: Git-release automation for `@bible-atlas/bible-text` is a separate later change.

## Open Questions

- Whether Seed's same-indent poem joining appears in real translations. This only affects the documented differences list.
