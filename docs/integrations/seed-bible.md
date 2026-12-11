# Seed Bible integration proposal

Integration with Seed Bible and the Free Use Bible API is proposed here. It is a plan for discussion. No Seed Bible or bible-api code has been changed.

## Sources examined

The original proposal below was checked against these upstream sources. The trial section records its own source ref:

| Repository                                                                        | Branch    | Commit     | Date       | License           |
| --------------------------------------------------------------------------------- | --------- | ---------- | ---------- | ----------------- |
| [HelloAOLab/bible-api](https://github.com/HelloAOLab/bible-api/commit/072271f2)   | `main`    | `072271f2` | 2026-12-04 | MIT               |
| [HelloAOLab/seed-bible](https://github.com/HelloAOLab/seed-bible/commit/e019922d) | `develop` | `e019922d` | 2026-12-04 | AGPL-3.0-or-later |

The Free Use Bible adapter was also run against live API data. See [Validation against real data](#validation-against-real-data).

## How the projects are organized

Two separate reading stacks were found. They share the Free Use Bible API but not code.

**`free-use-bible-api-react`** (in bible-api, MIT, version 1.16.0) is described as "the reading core of Seed Bible, packaged so any React app can use them". It contains:

- `BibleDataManager`: loads and caches translations, book lists and chapters through the `free-use-bible-api` client.
- `BibleReadingState`: reading position as `@preact/signals-core` signals. It handles navigation, verse selection, footnote selection and verse decorations.
- `ChapterContent`: renders an `ApiTranslationBookChapter` directly. `BibleReader` wraps it with navigation and loading states.
- `HighlightLayer` and `highlightRibbon`: draw highlights as SVG ribbons measured from the DOM.

**The Seed Bible app** (`packages/seed-bible`, AGPL) is a Preact application backed by CasualOS. It has its own, larger managers: `BibleReadingManager.tsx` (3,840 lines) and `BibleDataManager.tsx` (1,618 lines). It also has human-typed reference parsing in `parseVerseReference.ts`. It does not import `free-use-bible-api-react`.

The React package is the realistic integration target. It is MIT-licensed, it is a public SDK, and it is smaller and better separated.

The comparisons and offset advice in the original proposal describe the default
`restore` policy. For the trial, use `presentation` as described below; existing
raw-source decoration offsets then need no restored-space adjustment.

## Overlap with Bible Core

| Concern                     | free-use-bible-api-react                                          | Bible Core                                              |
| --------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| Data fetching and caching   | `BibleDataManager`                                                | Out of scope                                            |
| Chapter data model          | Raw `ApiTranslationBookChapter`                                   | Provider-independent `Passage`                          |
| Parsing chapter structure   | Inside `ChapterContent` (`splitVerseIntoSegments`)                | `fromFreeUseBible`                                      |
| Rendering                   | `ChapterContent`: one `span` per verse                            | `BibleText`: paragraph blocks containing verse segments |
| Navigation                  | `nextPosition`, `previousPosition` over a translation's book list | `adjacentChapters` over a fixed canon                   |
| Character-range decorations | `startIndex`/`endIndex` on verse plain text                       | `decoratePassage` on `verseText`                        |
| Whole-verse highlights      | `VerseHighlight` with a verse or `[first, last]`                  | Ranges covering the whole verse text                    |
| Book metadata               | From the API book list                                            | `BOOKS`, lookups by USFM, OSIS, name, slug              |
| Reference parsing           | Not in the package (the app has its own)                          | USFM references only                                    |
| Reading state and selection | Signals                                                           | Out of scope                                            |

Verse text is measured differently. The chapter format drops the space that a footnote marker replaces: "only", a marker, then "Son". Three implementations handle this differently:

| Implementation                              | Text of BSB John 3:16                 | Rule                                                                              |
| ------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------- |
| API simple format (`helloao-tools`)         | `… one and only Son, …`               | A marker stands in for a space when text touches on both sides.                   |
| `ChapterContent` decorations (`startIndex`) | `… one and onlySon, …`                | Parts are joined directly.                                                        |
| `ChapterContent` DOM                        | `… one and only  Son, …` (two spaces) | Spaces are added inside the footnote marker and before every formatted-text part. |
| Bible Core `verseText`                      | `… one and only Son, …`               | Same rule as the simple format.                                                   |

Bible Core matches the API's own simple format for all 93,291 verses tested. Decoration offsets from `ChapterContent` match Bible Core's up to the first footnote marker in a verse. After a marker they are one character short per restored space. Existing decorations need that adjustment before they are passed to `decoratePassage`.

`ChapterContent`'s DOM text differs from both: it adds a space before formatted text even when the data has none, and trims text before footnotes. Bible Core keeps DOM text equal to `verseText`, so selections can be mapped back to offsets.

## 1. What can be reused immediately

- **`fromFreeUseBible`.** It accepts the `ApiTranslationBookChapter` that `BibleDataManager` already loads: `fromFreeUseBible(readingState.chapterData.value)`. It has been verified on every chapter of three complete translations.
- **`validatePassage`.** It can check converted chapters in the React package's tests.
- **`decorate` and `decoratePassage`.** Character ranges are applied at UTF-16 offsets. Adjust existing `VerseDecoration` offsets for restored footnote spaces first.
- **Book metadata.** API book IDs are USFM codes, so `bookByUsfm` resolves them to OSIS codes, slugs and English names.

These are blocked from production use by the [licensing and distribution issues](#blockers) below.

## 2. What needs an adapter

- **Chapters.** Already covered by `fromFreeUseBible`.
- **Word-level data.** Chapters can link to word annotations (`thisChapterWordsLink`). Word data is rejected by the adapter and is not represented in the Passage model. Decide how to model it before writing an adapter.
- **Translation book lists.** Navigation in the React package follows `ApiTranslationBooks`. A translation can omit books, and a book's first chapter may not be 1. A canon with chapters starting at 1 is required by `adjacentChapters`. A small adapter from a book list to a canon, plus first-chapter support, would close this gap.

## 3. What functionality is duplicated

- Splitting verses into prose and poetry lines: `splitVerseIntoSegments` and the block building in `fromFreeUseBible`.
- Applying character ranges to text: `splitTextByDecorations` and `decorate`.
- Rendering structural scripture elements: headings, poetry indentation, footnote markers and words of Jesus.
- Previous and next chapter logic: `nextPosition`/`previousPosition` and `adjacentChapters`.

## 4. What could be replaced by Bible Core

In order of risk, lowest first:

1. Range splitting inside `ChapterContent` could call `decorate`.
2. Chapter parsing could become `fromFreeUseBible`. `ChapterContent` would then render a `Passage`. This also adds support for any other provider with a Bible Core adapter.
3. The chapter body could be rendered by Bible Core's React `BibleText`. The ribbon layer, selection and theme would stay in the package.

Step 3 changes the DOM from verse-centric to paragraph-centric. Ribbon measurement and verse click handling depend on the current DOM, so this step needs its own design review.

## 5. What should remain Seed Bible-specific

- Data loading, caching, offline storage and endpoint selection.
- Reading state, signals and navigation actions.
- Verse selection, footnote selection and the verse menu.
- The highlight ribbon layer and its colors.
- The `fuba-*` theme, light and dark modes, and `BibleReader` chrome.
- Default translations per language.
- Everything in the Seed Bible app: CasualOS integration, extensions, audio, playlists, chat, commentaries and datasets.

## 6. Independent upstream pull requests

Each of these is useful to bible-api on its own, whether or not Bible Core is adopted.

| PR                                                                                          | Repository | Size   | Evidence                                                                                                                   |
| ------------------------------------------------------------------------------------------- | ---------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| Add `descriptive?: boolean` to the public `FormattedText` schema, generated types and docs. | bible-api  | Small  | The parser emits it (`parser/types.ts`). BSB has it in 117 Psalms. `common-types.ts`, `types.gen.ts` and the docs omit it. |
| Render `descriptive` text as a title in `ChapterContent`.                                   | bible-api  | Small  | `ChapterContent.tsx` has no handling, so "A Psalm of David." renders as verse text.                                        |
| Use the footnote caller, or a sequence number, in footnote button labels.                   | bible-api  | Small  | Labels are `Open footnote ${noteId}`. Note IDs are internal: the only note in BSB Psalm 23 has ID 50.                      |
| Render paragraph line breaks as paragraph boundaries.                                       | bible-api  | Medium | `line_break` with a `paragraph` marker renders as an empty `div.fuba-line-break`.                                          |
| Measure decoration offsets and render DOM text with the simple-format separator rule.       | bible-api  | Medium | Offsets, DOM text and the simple format use three different rules, as shown [above](#overlap-with-bible-core).             |
| Offer a `Passage`-based renderer path that uses Bible Core.                                 | bible-api  | Large  | Depends on the blockers below.                                                                                             |

The first three are good first contributions. They are small, easy to review and fix visible issues.

## Blockers

These must be resolved before bible-api can depend on Bible Core:

- **The verse-count provenance is unresolved.** The code is MIT, like bible-api, but the bundled KJV verse counts may carry CC BY-SA terms. See the [data provenance notice](../../packages/bible-core/docs/NOTICE.md).
- **Bible Core is not on npm.** It is installed from Git releases, which most library consumers do not accept.
- **The package scope is `@bible-atlas/`.** It suggests an application-specific library. A neutral scope may be needed for adoption by other projects.
- **The installable renderer is a trial artifact.** Bible Text now provides built ESM and optional plain CSS. Publication and adoption by bible-api remain separate work. See [Trying one chapter](#trying-one-chapter).

Do not copy code from the Seed Bible app into Bible Core. The app is AGPL-licensed. Its reference parser is the most useful candidate, and reusing it requires the authors' agreement.

## Validation against real data

`fromFreeUseBible` was run over every chapter of three complete translations from `https://bible.helloao.org/api/<id>/complete.json`:

| Translation | Direction | Chapters | Before fix    | After fix |
| ----------- | --------- | -------- | ------------- | --------- |
| BSB         | ltr       | 1,189    | 117 rejected  | All valid |
| `eng_kjv`   | ltr       | 1,189    | All converted | All valid |
| ARBNAV      | rtl       | 1,189    | All converted | All valid |

The 117 rejections were Psalms with a `descriptive` title inside verse 1. That text is now kept in the verse as a `char` node with marker `d`. "All valid" means the chapter converted and passed `validatePassage`.

Verse text was also compared with the API's simple format, generated from the same data. After the separator fix, every verse matched: 31,086 in BSB, 31,102 in `eng_kjv` and 31,103 in ARBNAV. Before the fix, verses with a footnote between words ran those words together.

One upstream data issue was observed but not fixed. In `eng_kjv`, 615 text parts touch a words-of-Jesus part with no space, such as `said unto him,` followed by `Suffer it to be so`. BSB shows the same pattern, for example `Jesus answered,“Truly`. The simple format repeats it. Whitespace may be lost at character-style boundaries during parsing. This needs investigation in `helloao-tools` before a pull request.

## Suggested sequence

1. Resolve the verse-count provenance and publication questions.
2. Open the three small bible-api pull requests. Visible issues are addressed by those changes.
3. Propose replacing range splitting with `decorate`, with offsets proven equal by tests.
4. Propose `fromFreeUseBible` as `ChapterContent`'s parser, behind its existing props.
5. Discuss a `Passage`-based renderer with the maintainers before writing it.

## Trying one chapter

Try the app's chapter body on a throwaway Seed branch. Keep navigation, fetching,
selection state and persistence in Seed. Revert that branch to roll back.

The function locations here were read with `git show origin/develop:packages/seed-bible/seed-bible/components/BibleReader/BibleReader.tsx`
in the local Seed checkout, at commit `eb8b3e796089671c80f83206e06f8bd26c02257e`.
This is the fork's cached develop ref, not its feature-branch worktree.
No Seed files were changed. Line numbers refer to that exact ref.

### Install the artifacts

Run the [trial pack command](../../packages/bible-text/README.md#install-for-a-trial)
in Bible Core. Copy both generated archives into Seed's root `vendor/` directory:

Add this override to Seed's root `pnpm-workspace.yaml`. Keep its existing overrides:

```yaml
overrides:
  "@bible-atlas/bible-core": "file:./vendor/bible-atlas-bible-core-0.1.1.tgz"
```

Then run from the Seed workspace root:

```sh
pnpm --filter seed-bible add -E @bible-atlas/bible-core@file:../../vendor/bible-atlas-bible-core-0.1.1.tgz @bible-atlas/bible-text@file:../../vendor/bible-atlas-bible-text-0.1.0.tgz
```

The paths above are relative to `packages/seed-bible/package.json`.
Keep both `file:` dependencies, the override and the lockfile in the trial branch.
Keep Seed's Preact compatibility aliases. Do not install a second React runtime;
check that `react`, `react-dom` and `react/jsx-runtime` resolve to Preact.
Use the [checked Preact type mappings](../../packages/bible-text/examples/tsconfig.json)
if the declaration types conflict with Seed's JSX types.

### Replace the chapter body

Start with an already-loaded chapter. This minimal component keeps selected state,
keyboard focus and verse clicks outside the renderer:

```tsx
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { BibleText, type BibleVerseTarget } from "@bible-atlas/bible-text";
import "@bible-atlas/bible-text/styles.css";

export function TrialChapter({
  chapter,
  selected,
  focusedVerse,
  onVerseClick,
}: {
  chapter: unknown;
  selected: ReadonlySet<number>;
  focusedVerse: number;
  onVerseClick: (target: BibleVerseTarget) => void;
}) {
  const passage = fromFreeUseBible(chapter, undefined, { noteSpacing: "presentation" });
  return (
    <BibleText
      passage={passage}
      segmentProps={(segment) => ({
        className: selected.has(segment.verse) ? "sb-verse sb-selected" : "sb-verse",
        tabIndex: segment.start && segment.verse === focusedVerse ? 0 : -1,
        role: "button",
      })}
      onVerseClick={(target) => onVerseClick(target)}
    />
  );
}
```

Use `verseText(passage, verse)` instead of `getVersePlainText`. Under presentation
spacing it equals the raw source text concatenation. Convert Seed decorations
`startIndex`/`endIndex` to `BibleHighlight.start`/`end` without inserting spaces.
Keep Seed's target-content matching and decoration filtering before conversion.
Use `renderMark` to preserve decoration classes and styles on marked children.
The [package example](../../packages/bible-text/examples/preact-chapter.tsx)
shows a decorated chapter and a host note.

The trial replaces these renderer functions in `BibleReader.tsx`:

| Function or block                    | Lines at the inspected ref | Replacement                            |
| ------------------------------------ | -------------------------- | -------------------------------------- |
| `getPoemIndentLevel`                 | 369–382                    | Adapter poetry blocks                  |
| `reorderFootnoteBeforeLineBreak`     | 385–405                    | Adapter note placement                 |
| `isLineBreakPart`, `isFootnotePart`  | 406–424                    | Typed Core inline kinds                |
| `getInlineText`, `getVersePlainText` | 437–451                    | Core text helpers                      |
| `splitVerseIntoSegments`             | 602–691                    | Adapter segments                       |
| `renderInlineContent`                | 715–880                    | Bible Text inlines and highlights      |
| `renderChapterContent` verse node    | 1222–1405                  | `BibleText` and host callbacks         |
| `renderChapterContent` entry loop    | 1415–1576                  | Core block order and segment rendering |

These are replacement boundaries, not instructions to delete every line in the
ranges. Preserve selection, flare, annotation and decoration policy in callbacks.
The design's earlier 383–1609 window shifts at this ref; the relevant helpers now
start at 369 and `renderChapterContent` ends at 1576.

### Finish the Seed adapters

- Change `.sb-verse[data-verse-number]` selectors to `[data-verse]`. Read verse
  numbers from `data-verse`. A verse can have several spans; deduplicate selected
  verse numbers and use all spans for selection and ribbon measurements.
- Put the roving `tabIndex=0` only on `segment.start`. Use start segments for
  keyboard focus and navigation. Keep Seed's Enter/Space and touch-tap guards.
- Set `data-highlight-key`, fill and broadcast attributes through `segmentProps`.
  Group measured rectangles by key across segments. Existing run wrappers cannot
  cross Core paragraph boundaries, so adapt ribbon grouping in Seed.
- Pass Seed's `FootnoteButton` through `renderNote`. The adapter keeps the source
  numeric `noteId` in `note.source`; validate it before passing it to the button.
  Keep footnote selection and visibility state in Seed. Returned content is wrapped
  in `[data-bible-note]` automatically.
- Move `renderVerseNumberOrIcon` into `renderVerseNumber`. Preserve flare classes,
  annotation actions and the hidden-number annotation icon. Its output is wrapped
  in `[data-verse-number]`. Keep existing highlight resolution and state lookups.

The [DOM and offset contract](../../packages/bible-text/README.md#dom-and-offset-contract)
is authoritative. Exclude notes, numbers and presentation spaces when collecting
text for offsets. Whole-verse selection still belongs to Seed.

### Known differences to check

- Core uses paragraph-first DOM. Selection, keyboard focus and ribbons need the
  segment changes above. Cross-verse highlight wrappers need grouping by key.
- Inline headings become heading blocks. Seed currently renders an inline `strong`.
- Consecutive same-indent poem items become separate lines. Seed joins them.
  This case was not found in the bundled fixtures and remains unverified.
- Core preserves trailing source whitespace before notes. Seed calls `trimEnd()`.
  Control note-marker spacing in the host's `renderNote`.
- Presentation-mode subtitle `heading.text` omits inferred spaces. Render its
  structured `content` when present, as Bible Text does.
- React declaration types need the Preact compatibility mappings described above.
- Default footnotes need native Popover API support. Seed should use its own note
  button. Deterministic note IDs and `popovertarget` were checked under Preact.
- Only a bridge's start verse has an anchor. Use `resolveVerse` inside a bridge.
  Seed's Free Use Bible data has no bridges.
- Exhaustive downstream inline switches need a `space` branch. Presentation spaces
  are visible but have zero offset width. Existing default/literal policies stay
  unchanged.

Compare John 3 and Psalm 23 first. Check a highlight starting at `Son` after the
John 3:16 footnote, a verse across poetry lines, visible host note text, verse
clicks and ribbon continuity before expanding the trial.
