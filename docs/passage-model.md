# Passage model

A `Passage` is one chapter of scripture in a provider-independent form. It is produced by adapters and consumed by renderers. It is the main public contract of Bible Core.

This page explains what the model represents and what consumers can rely on. Exact type signatures are in the [API reference](../packages/bible-core/docs/API.md#passage-model).

## Shape

```text
Passage { book, chapter, blocks[], translation?, metadata? }
└── Block   heading | para | poetry | table | lineBreak
    └── VerseSegment { verse, start, identity?, content: Inline[] }
        └── Inline  text | em | wj | char | link | break | note | space
```

- Blocks are kept in document order.
- Verse text is held in verse segments, inside `para`, `poetry`, and table cell blocks.
- A verse that crosses a block boundary is split into several segments. Only the first has `start: true`.
- Inline content is a tree. Child nodes are held in `em`, `wj`, `char` and `link` containers.

## Guarantees

Consumers can rely on these rules for any passage produced by a Bible Core adapter. Every violation is reported with its path by `validatePassage(passage)`. Run it in the tests of any adapter you write.

| Rule                                                                                        | Why it matters                                     |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `book` is a non-empty string and `chapter` is a positive integer.                           | The passage can always be identified.              |
| Each verse number has exactly one segment with `start: true`.                               | One verse number and one anchor ID are rendered.   |
| A verse's `start` segment comes before its continuation segments.                           | Document order matches reading order.              |
| `identity.start.number` equals `verse`, and `identity.end` is not before it.                | Bridges such as `11-12` are keyed by their start.  |
| A verse number is covered by at most one verse, counting bridge ends. Suffixes are ignored. | Each covered verse resolves to one owning group.   |
| `poetry.indent` is 1, 2, 3 or 4.                                                            | Renderers can map indent levels to fixed styles.   |
| A heading with `content` has `text` equal to the visible text of that content.              | Plain-text consumers can ignore `content` safely.  |
| `char` nodes have a non-empty `marker`; `link` nodes have a string `href`.                  | Renderers can switch on markers without checks.    |
| `translation.direction`, when present, is `ltr` or `rtl`.                                   | Components can set `dir` without parsing metadata. |
| Unrepresentable content is rejected with `SourceError`. Content is never dropped silently.  | Missing text is a loud failure, not a quiet bug.   |

These rules are not guaranteed:

- Verses are not guaranteed to be in ascending order, or complete. Versification differs between translations.
- `book` is not checked against a canon. Resolve it with `bookByUsfm(passage.book)`.
- Verse 0 is allowed. Some sources use it for a heading or title before verse 1.
- Strings are raw text, not HTML. Render them as text. Never insert them as markup.
- `link.href` comes from the source. Validate or rewrite it before rendering, for example with the components' `linkHref` option.

## Visible text and offsets

A verse's visible text is joined across its segments by `verseText(passage, verse)`. Notes, line breaks and presentation spaces are excluded. Headings are not part of any verse.

Highlight and search ranges are measured in UTF-16 code units of that text. Ranges are half-open: `[start, end)`. Ranges are applied by `decoratePassage`. Each segment's `offset` within the verse is recorded. The same offsets are kept in the [component DOM](./customization.md#dom-and-offset-contract). Browser selections can be mapped back to ranges.

A presentation space is `{ kind: "space" }`. It is displayed as one U+0020 space by renderers and contributes no text to offsets. It is never split or annotated by `decorate` or `decoratePassage`. It is accepted in verses, headings and nested inline containers by `validatePassage`. Passages without this kind keep their text and offsets. Exhaustive inline switches must handle the new kind.

```ts
import { decorate, inlineText, type Inline } from "@bible-atlas/bible-core/passage";

const content: Inline[] = [
  { kind: "text", text: "only" },
  { kind: "note", text: "A note" },
  { kind: "space" },
  { kind: "text", text: "Son" },
];
const text = inlineText(content); // "onlySon"
const decorated = decorate(content, [{ start: 4, end: 7 }]); // Only "Son" is annotated.
```

Bridge text and highlights are keyed by the start verse. For an 11–12 bridge, use key 11 and offsets over its combined text, including continuations. Use `resolveVerse(passage, 12)` to find that start segment. `selectVerses(passage, [11, 12])` returns the complete group once. See the [coverage and highlighting example](../packages/bible-core/docs/API.md#text-and-annotations).

## How source structures are represented

| Source structure        | Representation                                                                       | USJ                       | Free Use Bible                       |
| ----------------------- | ------------------------------------------------------------------------------------ | ------------------------- | ------------------------------------ |
| Book                    | `passage.book` (source code, normally USFM)                                          | `book.code`               | `book.id`                            |
| Chapter and verse       | `passage.chapter`, `segment.verse`                                                   | Yes                       | Yes                                  |
| Verse bridges, suffixes | `segment.identity`, such as `{ start: 3a, end: 4b }`                                 | Yes                       | Not in source                        |
| Translation             | `passage.translation` (`id`, `name`, `language`, `direction`)                        | Not in source             | Yes; full record in `metadata`       |
| Paragraphs              | `para` blocks; source marker in `marker` (`p`, `m`, `pi1`)                           | Yes                       | Yes, from paragraph line breaks      |
| Poetry                  | `poetry` blocks with `indent` 1–4                                                    | `q1`–`q4`                 | `poem` levels 1–4                    |
| Headings                | `heading` blocks; `level` 0 is a descriptive title                                   | `s`, `s1`–`s4`, `ms`, `d` | Headings and Hebrew subtitles        |
| Descriptive titles      | Level 0 heading, or `char` marker `d` when the source puts it inside a verse         | `d` paragraph             | `descriptive` text inside a verse    |
| Words of Jesus          | `wj` container                                                                       | `wj`                      | `wordsOfJesus`                       |
| Other character styles  | `em` for `add` and `it`; `char` with the source `marker` for the rest                | Yes                       | Not in source                        |
| Footnotes               | Zero-width `note` with `marker`, `caller`, `text` and structured `content`           | Yes                       | Yes, resolved from the footnote list |
| Cross-references        | `note` with marker `x`                                                               | Yes                       | Not in source                        |
| Tables                  | `table` blocks with cells of verse segments                                          | Yes                       | Not in source                        |
| Line breaks             | `break` inline within a verse, or `lineBreak` block between blocks                   | Not in source             | Yes                                  |
| Presentation spaces     | Zero-width `space` inline displayed as one space                                     | Not emitted               | Opt-in presentation policy           |
| Word-level data         | Not modeled. USJ `w` markup is kept as `char` with its attributes (such as `strong`) | Kept as `char`            | Rejected with `SourceError`          |
| Right-to-left text      | `passage.translation.direction`                                                      | Not in source             | Yes                                  |

Source details without a typed field are kept in `marker` and `attributes`. Consumers can read them, but they are provider-specific and not part of the stable contract.

## Real-data validation

The Free Use Bible adapter has been run over every chapter of three complete translations from the public API: BSB, KJV (`eng_kjv`) and ARBNAV (right-to-left). All 3,567 chapters convert and pass `validatePassage`. The text of all 93,291 verses was matched against the API's plain-text ("simple") format after provider newlines were removed. Actual passage text was compared unchanged. A small set of these chapters is kept as conformance fixtures. See [Adapter development](./adapters.md#conformance-tests).

## Free Use Bible text policies

Structural separators are represented as layout by default. They are excluded from `verseText`, so text on either side of a poetry or paragraph boundary is concatenated.

Two independent policies are accepted in the third argument of `fromFreeUseBible`. The second argument is reserved for word data. Import `FreeUseBibleOptions` from the package root or the Free Use Bible adapter entry point.

```ts
const passage = fromFreeUseBible(chapter, undefined, {
  separatorProjection: "simple",
  noteSpacing: "literal",
});
```

- `separatorProjection: "none"` is the default. With `"simple"`, a single space is written as explicit text at a source poetry or line/paragraph boundary within a verse. Layout blocks and inline breaks are retained. Spaces are not duplicated when a break is followed by a poetry block or when boundary whitespace is already present. The added space is kept outside `wj` spans. Chapter-level breaks between verses add no verse text.
- `noteSpacing: "restore"` is the default. A space is inferred after a note between non-whitespace characters when the next item is text rather than a poem line. With `"literal"`, only these inferred marker spaces are suppressed, including in subtitles. Explicit source whitespace is kept. Notes remain zero-width in every mode.

- `noteSpacing: "presentation"` emits `space` inlines wherever `"restore"` infers a note space. It also inserts one before a formatted object text part that touches the preceding verse text without whitespace, unless the part starts a poem line. Plain strings are concatenated without added spaces. Note and formatting rules produce only one space at a shared boundary. The same rules apply to subtitles.

With presentation spacing and the default separator projection, `verseText` equals the raw concatenation of the source's strings and `.text` parts. John 3:16 contains `onlySon` in offset text while its inlines preserve a displayed space after the note. John 3:3 contains `replied,“Truly`, with a presentation space before the words-of-Jesus span. Neither Psalm 23:1 poem line is preceded by an inferred space. Subtitle `heading.text` also excludes presentation spaces; render its `content` when available.

Omitted options preserve existing adapter results. Simple separator projection matches the provider's layout separators. It does not recover original spacing or trim source text. Exact-text tests are described in [Adapter development](./adapters.md#conformance-tests).

Every space inserted as text counts as one UTF-16 code unit. Presentation spaces have zero width. Simple separator projection still adds counted text spaces when combined with presentation spacing. For example, BSB Psalm 23:2 has `He leads` at offset 39 by default and at offset 40 with simple separator projection. Suppressing inferred marker spaces shifts subsequent offsets back by one per suppressed space. Compute highlights, searches, note positions and selections from the passage produced with the same options. Words-of-Jesus spans remain attached to their original source text.
