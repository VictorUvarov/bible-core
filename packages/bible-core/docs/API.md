# API reference

Import any export from `@bible-atlas/bible-core`. Each subpath below exposes its module's exports. The package is ESM-only and has no runtime dependencies. Types shown here are TypeScript types; type-only exports do not exist at runtime.

| Subpath                                           | Contents                                                      |
| ------------------------------------------------- | ------------------------------------------------------------- |
| `@bible-atlas/bible-core/books`                   | Book metadata, lookups, and default verse counts              |
| `@bible-atlas/bible-core/refs`                    | References, verse selections, and chapter navigation          |
| `@bible-atlas/bible-core/passage`                 | Passage types, text helpers, `validatePassage`, `SourceError` |
| `@bible-atlas/bible-core/adapters/usj`            | USJ input type and adapters                                   |
| `@bible-atlas/bible-core/adapters/free-use-bible` | Free Use Bible chapter adapter                                |

## Books

### `BibleBook`

```ts
type BibleBook = {
  order: number;
  usfm: string;
  osis: string;
  name: string;
  slug: string;
  chapters: number;
};
```

`order` is the book's position in the default canon. `usfm` is a book code such as `JHN`; `osis` is an abbreviation such as `John`. `name` and `slug` are display and URL identifiers. `chapters` is the number of chapters.

### Constants

- `BOOKS: BibleBook[]` contains the 66 books in the default Protestant canon, ordered from Genesis to Revelation. Treat this shared array and its entries as read-only: default lookup indexes are constructed at module initialization and do not track mutations.
- `CHAPTER_VERSE_COUNTS: Readonly<Record<string, readonly number[]>>` maps OSIS codes to arrays of KJV verse counts. Array index zero is chapter 1. These are default versification bounds, not a guarantee about another translation. Treat the shared data as read-only.
- `MAX_VERSE_NUMBER` is `176`, the largest chapter verse count in the default KJV data.

### Book lookups

```ts
bookByUsfm(usfm: string, canon?: readonly BibleBook[]): BibleBook | undefined
bookByOsis(osis: string, canon?: readonly BibleBook[]): BibleBook | undefined
bookBySlug(slug: string, canon?: readonly BibleBook[]): BibleBook | undefined
resolveBook(raw: string, canon?: readonly BibleBook[]): BibleBook | undefined
isNewTestament(book: BibleBook): boolean
```

The optional canon defaults to `BOOKS`. USFM and slug lookups ignore case; OSIS lookup is case-sensitive. These three exact-identifier lookups do not remove spaces or hyphens. For duplicate identifiers in a custom canon, they return the first match.

`resolveBook` matches a USFM code, OSIS abbreviation, name, or slug, ignoring case, whitespace, and hyphens. It also recognizes `Psalm` for a book with USFM code `PSA`. It returns `undefined` when no book matches and throws an `Error` if two distinct custom books have the same normalized key. It does not normalize Unicode or support a separate localized alias list. `isNewTestament` checks `order >= 40`; that convention may not apply to a custom canon.

```ts
import { bookByOsis, resolveBook } from "@bible-atlas/bible-core/books";

resolveBook("1 Samuel")?.usfm; // "1SA"
resolveBook("psalm")?.osis; // "Ps"
bookByOsis("John")?.chapters; // 21
bookByOsis("john"); // undefined
```

## References

### USFM references

```ts
type UsfmRef = { book: string; chapter: number; verse?: number; verseEnd?: number };
type ReferenceConfig = {
  canon: readonly BibleBook[];
  chapterVerseCounts: Readonly<Record<string, readonly number[]>>;
};
type ReferenceValidation =
  | { ok: true; reference: UsfmRef }
  | { ok: false; reason: "malformed" | "unknown-book" | "out-of-range" | "missing-bounds" };

validateUsfmRef(ref: string, config?: ReferenceConfig): ReferenceValidation
parseUsfmRef(ref: string, config?: ReferenceConfig): UsfmRef | null
formatUsfmRef(ref: UsfmRef): string
```

Input syntax is `BOOK.chapter`, `BOOK.chapter.verse`, or `BOOK.chapter.verse-end`, with positive decimal integers and an inclusive range end. Book codes are case-insensitive on input; successful results use the canon's USFM code. Whitespace, leading zeroes, suffixes, and cross-chapter ranges are not accepted. Chapter and verse bounds must be available even for chapter-only references.

`validateUsfmRef` distinguishes malformed syntax, an unknown USFM book, a chapter or verse outside its bounds, and missing or invalid verse-count data. `parseUsfmRef` returns `null` for any validation failure. Both default to `BOOKS` and `CHAPTER_VERSE_COUNTS`; provide both fields of `ReferenceConfig` to validate against other versification. `formatUsfmRef` formats the supplied values without validation or normalization.

```ts
import { parseUsfmRef, validateUsfmRef, type ReferenceConfig } from "@bible-atlas/bible-core/refs";
import { BOOKS } from "@bible-atlas/bible-core/books";

parseUsfmRef("jhn.3.16-18"); // { book: "JHN", chapter: 3, verse: 16, verseEnd: 18 }
validateUsfmRef("JHN.3.37"); // { ok: false, reason: "out-of-range" }

// A partial counts table only validates chapters for which bounds are supplied.
const config: ReferenceConfig = { canon: BOOKS, chapterVerseCounts: { John: [51] } };
validateUsfmRef("JHN.2", config); // { ok: false, reason: "missing-bounds" }
```

### OSIS and chapter navigation

```ts
type ChapterRef = { osis: string; chapter: number; book: BibleBook };

parseOsisRef(ref: string): { book: BibleBook; chapter: string | undefined; verse: string | undefined } | null
adjacentChapters(osis: string, chapter: number, canon?: readonly BibleBook[]): {
  prev: ChapterRef | null;
  next: ChapterRef | null;
}
osisBook(osisRef: string | null | undefined): string | undefined
osisChapter(osisRef: string): string
osisChapterRef(osis: string, chapter: number): string
```

`parseOsisRef` resolves its case-sensitive book against the default canon, splits on dots, ignores parts after the verse, and does not validate the chapter or verse strings. `osisBook` returns the first component or `undefined` if it is empty; `osisChapter` joins the first two components, and `osisChapterRef` joins its arguments. None validates a reference.

`adjacentChapters` validates a case-sensitive OSIS book and an integer chapter against the supplied canon, defaulting to `BOOKS`. It follows array order across book boundaries. An invalid input returns `{ prev: null, next: null }`; either neighbor can also be `null` at the ends of a valid canon.

```ts
import { adjacentChapters, parseOsisRef } from "@bible-atlas/bible-core/refs";

parseOsisRef("John.3.16")?.chapter; // "3"
adjacentChapters("John", 21).next?.osis; // "Acts"
```

### Verse selection

```ts
parseVerseSelection(selection: string, verseCount?: number): number[] | null
formatVerseSelection(verses: readonly number[]): string
```

`parseVerseSelection` reads a comma-separated list of positive verses and inclusive ranges, such as `1-3,5`. It returns sorted, unique verse numbers. It returns `null` for spaces, leading zeroes, empty items, a reversed range, or a verse above `verseCount`. `verseCount` defaults to `MAX_VERSE_NUMBER`, so a range taken from a URL cannot expand without bound. `formatVerseSelection` is the inverse: it sorts, removes duplicates and joins runs. It does not validate its input.

```ts
import { formatVerseSelection, parseVerseSelection } from "@bible-atlas/bible-core/refs";

parseVerseSelection("1-3,5"); // [1, 2, 3, 5]
parseVerseSelection("3-1"); // null
formatVerseSelection([5, 1, 2, 3]); // "1-3,5"
```

`parsePassage` reads a single verse or range for one chapter and can ask the caller to redirect:

```ts
type PassageResult =
  | { ok: true; from: number; to: number }
  | { redirect: string }
  | { notFound: true };

parsePassage(versesParam: string | undefined, verseCount: number): PassageResult
```

`verseCount` must be a positive safe integer. An absent parameter selects the entire chapter. Otherwise, use a positive integer or an inclusive `from-to` range within the chapter. Invalid input returns `notFound`. A full chapter expressed as a range redirects to `""`; a repeated-verse range redirects to its single verse. The caller decides how to apply a redirect.

```ts
import { parsePassage } from "@bible-atlas/bible-core/refs";

parsePassage(undefined, 31); // { ok: true, from: 1, to: 31 }
parsePassage("1-31", 31); // { redirect: "" }
parsePassage("3-3", 31); // { redirect: "3" }
parsePassage("3-5", 31); // { ok: true, from: 3, to: 5 }
parsePassage("0", 31); // { notFound: true }
```

## Passage model

### `Passage`, `Block`, and verses

A `Passage` is `{ book: string; chapter: number; blocks: Block[]; translation?: PassageTranslation; metadata?: Record<string, unknown> }`. The `book` value comes from the source; the model itself does not validate it against a canon. The guarantees consumers can rely on are listed in [Passage model](https://github.com/VictorUvarov/bible-core/blob/main/docs/passage-model.md#guarantees). `blocks` are ordered and use a `kind` discriminant:

| `kind`      | Fields                                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| `heading`   | `level`, `text`, optional `marker`, `content: Inline[]`, and `attributes`                                               |
| `para`      | `verses: VerseSegment[]`, optional `marker` and `attributes`                                                            |
| `poetry`    | `indent: 1 \| 2 \| 3 \| 4`, `verses`, optional `marker` and `attributes`                                                |
| `table`     | `rows`, each with `cells: TableCell[]` and optional `marker` and `attributes`; the table also has optional `attributes` |
| `lineBreak` | Optional `marker`                                                                                                       |

`TableCell` has `marker: string`, `verses: VerseSegment[]`, and optional `align: string`, `colspan: number`, and `attributes`. A `VerseSegment` contains `verse: number`, `start: boolean`, `content: Inline[]`, and optional `identity: VerseIdentity`. A verse continuing in another block or cell can have multiple segments; `start` identifies its first segment.

`VerseLabel` is `{ number: number; suffix?: string }`. `VerseIdentity` is `{ start: VerseLabel; end?: VerseLabel }`; it keeps labels such as `3a-4b` when supplied by a source. Segment `verse` is the start number, not a list of all verses covered by a bridge.

### `PassageTranslation`

```ts
type PassageTranslation = {
  id: string;
  name?: string;
  language?: string;
  direction?: "ltr" | "rtl";
};
```

Translation details copied from the source when it identifies them. `language` uses the source's code system, such as ISO 639-3 `eng`; it is not necessarily a BCP 47 tag. `direction` is the writing direction. Provider-specific fields, such as license terms, stay in `metadata`.

### Inline content

`Inline` is an `InlineTree<{ kind: "text"; text: string }>`; `InlineTree<Leaf>` is the union of the leaf type and these container or non-text nodes:

| `kind`  | Fields                                                                                     |
| ------- | ------------------------------------------------------------------------------------------ |
| `em`    | `children`, optional `marker` and `attributes`                                             |
| `link`  | `href`, `children`                                                                         |
| `wj`    | `children`, optional `marker` and `attributes` (words of Jesus)                            |
| `char`  | `marker`, `children`, optional `attributes`                                                |
| `break` | No additional fields                                                                       |
| `note`  | `text`, optional `caller: string \| null`, `marker`, `content: Inline[]`, and `attributes` |

Container `children` recursively use the same `InlineTree<Leaf>`. Note content remains `Inline[]`, even in a decorated tree. Renderers should walk the discriminated union and decide how to present markers, notes, links, and metadata. The package does not render or sanitize HTML.

### Text and annotations

```ts
inlineText(content: readonly Inline[]): string
verseText(passage: Passage, verse: number): string

type DecoratedInline<T> = InlineTree<{ kind: "text"; text: string; annotations: T[] }>;
type DecoratedVerseSegment<T> = Omit<VerseSegment, "content"> & {
  content: DecoratedInline<T>[];
  offset: number;
};
type DecoratedTableCell<T> = Omit<TableCell, "verses"> & { verses: DecoratedVerseSegment<T>[] };
type DecoratedBlock<T> = /* Block with decorated verse segments and table cells */;
type DecoratedPassage<T> = Omit<Passage, "blocks"> & { blocks: DecoratedBlock<T>[] };
decorate<T extends { start: number; end: number }>(
  content: readonly Inline[],
  ranges: readonly T[],
): DecoratedInline<T>[]
decoratePassage<T extends { start: number; end: number }>(
  passage: Passage,
  ranges: ReadonlyMap<number, readonly T[]>,
): DecoratedPassage<T>
```

`inlineText` concatenates text recursively, excluding notes and breaks. `decorate` measures offsets across the same visible text, in UTF-16 code units, with half-open `[start, end)` ranges. It splits text at boundaries, preserves wrappers and notes, and puts overlapping original range objects in each text leaf's `annotations`, ordered by start offset. Notes and breaks have zero width; note contents are not decorated. Ranges are not validated or clamped: callers should supply meaningful bounds and avoid splitting surrogate pairs or grapheme clusters.

`verseText` joins the visible text of all segments for a verse without separators, in block order and, for tables, row and cell order. Headings and line breaks contribute nothing. Bridges are keyed by their start verse; an absent verse returns an empty string. `decoratePassage` uses this text as the basis for verse-relative, half-open UTF-16 ranges, keyed by verse number. Each decorated segment's `offset` is its start within that verse. Ranges are not validated or clamped, and annotations retain the original range objects. Renderers mapping DOM selections back to offsets must not insert text nodes between a verse's segments.

```ts
import { decorate, inlineText, type Inline } from "@bible-atlas/bible-core/passage";

const content: Inline[] = [
  { kind: "text", text: "ab" },
  { kind: "link", href: "/example", children: [{ kind: "text", text: "cd" }] },
];
inlineText(content); // "abcd"
const decorated = decorate(content, [{ start: 1, end: 3, id: "highlight" }]);
// "b" and "c" carry the range; the link remains a link.
```

```ts
import { decoratePassage, verseText, type Passage } from "@bible-atlas/bible-core/passage";

declare const passage: Passage;
const visible = verseText(passage, 1);
const decoratedPassage = decoratePassage(passage, new Map([[1, [{ start: 1, end: 3 }]]]));
// The range applies to offsets 1–3 in visible, even across segments.
```

### Validation

```ts
type PassageIssue = { path: string; message: string };

validatePassage(passage: unknown): PassageIssue[]
```

`validatePassage` checks a value against the documented [Passage guarantees](https://github.com/VictorUvarov/bible-core/blob/main/docs/passage-model.md#guarantees). It returns every issue in document order, or an empty array. Each `path` locates the issue, such as `$.blocks[2].verses[0].start`. It accepts `unknown`, so it can check untrusted data as well as adapter output. Use it in adapter tests.

```ts
import { validatePassage } from "@bible-atlas/bible-core/passage";

validatePassage({ book: "JHN", chapter: 0, blocks: [] });
// [{ path: "$.chapter", message: "Expected a positive integer" }]
```

### `SourceError`

`SourceError` extends `Error` and exposes `readonly path: string` and `readonly marker?: string`. Its constructor is `new SourceError(message, path, marker?)`. Adapters throw it for malformed or unsupported source data. Paths identify locations in the input; `marker` may identify the unsupported source structure.

```ts
import { SourceError, fromUsj } from "@bible-atlas/bible-core";

const input: unknown = { type: "USJ", content: [] };
try {
  fromUsj(input);
} catch (error) {
  if (error instanceof SourceError) console.error(error.path, error.marker, error.message);
  else throw error;
}
```

## Source adapters

Adapters convert already-loaded data; neither adapter fetches scripture or supplies translation licensing. They accept `unknown` and validate input at runtime. Preserve and display source attribution and direction as required by the source.

### USJ

```ts
type UsjNode = {
  type: string;
  marker?: string;
  code?: string;
  number?: string | number;
  caller?: string | null;
  content?: (UsjNode | string)[];
  [key: string]: unknown;
};

fromUsj(usj: unknown): Passage
fromUsjChapters(input: unknown): Passage[]
```

Both expect a `type: "USJ"` document with a `content` array, book and chapter nodes, and supported content in document order. `fromUsj` requires exactly one chapter; `fromUsjChapters` requires at least one and returns all chapters in order. Both throw `SourceError` on malformed input or unsupported structures.

Supported paragraph markers are `p`, `m`, `pi` followed by optional digits, poetry markers `q1` through `q4`, and headings `s` or `s1` through `s4`, `ms` followed by optional digits, and `d`. Tables accept `table:row`/`row` and `table:cell`/`cell` nodes. Character nodes preserve generic markers; `wj` becomes words of Jesus and `add`/`it` become emphasis. The adapter keeps notes and extra attributes where the passage model supports them. Verse labels allow a positive number, optional one-letter suffix, and optional inclusive bridge, such as `3a-4b`. Unsupported structural markers cause an error.

```ts
import { fromUsj, type UsjNode } from "@bible-atlas/bible-core/adapters/usj";

const document: UsjNode = {
  type: "USJ",
  content: [
    { type: "book", code: "PSA" },
    { type: "chapter", number: "23" },
    { type: "para", marker: "q1", content: [{ type: "verse", number: "1" }, "Text"] },
  ],
};
const passage = fromUsj(document); // PSA, chapter 23, with a poetry block
```

### Free Use Bible

```ts
fromFreeUseBible(input: unknown, wordData?: unknown): Passage
```

Input is a standard-format chapter response with `translation`, `book.id`, and `chapter` containing a positive integer `number`, `footnotes` array, and `content` array. The adapter sets `passage.translation` from the translation's `id`, `name`, `language` and `textDirection`, and copies the full translation record into `passage.metadata.translation`. Optional language and license fields must be strings or `null`; `textDirection`, if supplied, must be `ltr` or `rtl`. It converts supported headings, Hebrew subtitles, verses, line breaks, poetry, notes, words of Jesus, and descriptive titles. A descriptive title inside a verse (`descriptive: true`, from USFM `\d`) stays verse text, wrapped in a `char` node with marker `d`. The format drops the space that a footnote marker replaces, so `"only"`, a marker, `"Son"` would read "onlySon". The adapter restores that space with the rule the API uses for its simple format: text touches on both sides of the marker and the next part is not a poetry line. It throws `SourceError` for malformed data, unsupported content or fields, unknown note references, and word annotations. Passing any defined `wordData` argument or embedding `words`, `wordData`, or `wordAnnotations` in the response or chapter is unsupported.

```ts
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";

const passage = fromFreeUseBible({
  translation: {
    id: "example",
    language: "eng",
    textDirection: "ltr",
    licenseUrl: null,
    licenseNotes: null,
  },
  book: { id: "JHN" },
  chapter: { number: 1, footnotes: [], content: [{ type: "verse", number: 1, content: ["Text"] }] },
});
```
