# Bible core

Bible core provides book metadata, reference helpers, a passage model, and source adapters. It has no runtime dependencies. It exports ESM JavaScript and TypeScript declarations under its existing `@bible-atlas/bible-core` name. See [NOTICE.md](./packages/bible-core/docs/NOTICE.md) for data provenance and unresolved distribution rights before sharing this repository.

## Installation

Install from a GitHub repository, substituting its owner, repository, and a commit or tag:

```sh
pnpm add github:OWNER/REPOSITORY#COMMIT_OR_TAG
```

Git installations build the package during preparation. Enable install scripts and make pnpm, Node.js, and the development dependencies available to the Git dependency build. Pin a commit or tag for reproducible installs. The package metadata does not contain a repository URL. After a transfer, update the Git dependency URL; the package name and imports stay the same.

The package is ESM-only. Node.js support for development is ^22.18, ^24.11, or >=26.

## Development

Use pnpm 11.13.1 and Node.js 26, then run `pnpm install` at the workspace root. Core lives in `packages/bible-core`; additional packages belong under `packages/`.

Run the shared workspace checks from the root:

```sh
pnpm run build
pnpm run typecheck
pnpm run format:check
pnpm run lint
pnpm test
pnpm run test:pack
pnpm run fallow
```

Use `pnpm run format` to format the workspace. Build, typecheck, test, and pack checks aggregate package scripts. For a Core-only command, use `pnpm --filter @bible-atlas/bible-core run build` (or `typecheck`, `test`, `test:pack`). Shared Vite+, Fallow, and TypeScript configuration stays at the root. The pack test checks an independent archive consumer.

Import any public API from the root entry point, or use a module subpath. The [API reference](./packages/bible-core/docs/API.md) documents signatures, types, examples, and edge cases.

```ts
import { resolveBook, parseUsfmRef, fromUsj, type Passage } from "@bible-atlas/bible-core";
import { decorate } from "@bible-atlas/bible-core/passage";
```

## Books and references

`BOOKS` lists the 66 books in Atlas's Protestant canon in order. Each `BibleBook` has an order, USFM and OSIS codes, an English name, a URL slug, and a chapter count. `CHAPTER_VERSE_COUNTS` maps OSIS codes to zero-indexed arrays of KJV verse counts; `MAX_VERSE_NUMBER` is 176, the length of Psalm 119.

- `resolveBook(raw, canon?)` looks up a USFM code, OSIS abbreviation, English name, or slug, ignoring case, spaces, and hyphens. `bookByUsfm`, `bookByOsis`, and `bookBySlug` look up one identifier; OSIS lookup is case-sensitive, while USFM and slug lookup ignore case. These functions return `undefined` for unknown books. Pass an ordered `BibleBook[]` as `canon` to use a different set of books.
- `isNewTestament(book)` uses the book's order: 40 and above is New Testament under the Atlas default canon.
- `validateUsfmRef(ref, config?)` validates a chapter, verse, or same-chapter range such as `JHN.3.16-18`. It returns `{ ok: true, reference }` or `{ ok: false, reason }`, where the reason is `malformed`, `unknown-book`, `out-of-range`, or `missing-bounds`. A `ReferenceConfig` contains an ordered `canon` and `chapterVerseCounts` keyed by OSIS code. Omit it for the Atlas canon and KJV counts.
- `parseUsfmRef(ref, config?)` performs the same validation and returns the reference or `null`. `formatUsfmRef(ref)` formats a `UsfmRef` without validating it.
- `adjacentChapters(osis, chapter, canon?)` returns the previous and next chapter, crossing book boundaries in canon order. Invalid input returns `null` for both neighbors.
- `parseOsisRef(ref)` splits a known case-sensitive OSIS book and optional chapter and verse strings; it does not validate the numeric parts. `osisBook`, `osisChapter`, and `osisChapterRef` extract or join OSIS components without validating them.
- `parsePassage(versesParam, verseCount)` validates a numeric verse or range within a chapter. It returns an `{ ok: true, from, to }` selection, a `{ redirect }` for a canonicalized full-chapter or repeated-verse range, or `{ notFound: true }`.

```ts
resolveBook("1-samuel")?.usfm; // "1SA"
parseUsfmRef("jhn.3.16-18"); // { book: "JHN", chapter: 3, verse: 16, verseEnd: 18 }
validateUsfmRef("JHN.3.37"); // { ok: false, reason: "out-of-range" }
```

The defaults describe KJV versification, not the bounds of every translation. Supply the canon and chapter counts for the translation being validated.

Custom book names can use Unicode, but lookup does not yet normalize equivalent Unicode spellings or accept localized aliases. A future revision can add locale-tagged aliases and Unicode normalization. The default names are English.

## Passage model

A `Passage` has a book code, chapter number, ordered blocks, and optional source metadata. Blocks include headings, paragraphs, poetry, line breaks, and tables. Tables contain rows and cells; cells, paragraphs, and poetry contain `VerseSegment` values. A segment has a numeric verse, inline content, and a `start` flag. A verse spanning blocks has one segment per block; only the first is marked as the start. Its optional `identity` records verse-label suffixes and bridge endpoints without losing labels such as `3a-4b`.

`Inline` covers text, emphasis, links, words of Jesus, generic character markers, line breaks, and structured notes. Notes may carry a caller, marker, child content, and attributes. A renderer walks the tree and chooses its own markup; this package does not generate HTML.

`InlineTree<Leaf>` shares the inline containers across `Inline`, `DecoratedInline<T>`, and custom text leaves. Containers retain their markers and attributes; note content remains an unannotated `Inline[]`.

`SourceError` reports an adapter error with a source `path` and optional `marker`, so callers can locate unsupported or malformed input.

The Free Use Bible adapter keeps language and direction in source metadata. A source-independent, typed language and direction API is planned for a later revision; renderers should apply the source's language and direction where available.

## Source adapters

Bible Atlas keeps its adapter for stored Atlas markup in `src/lib/bible/atlas.ts`. Other applications can convert their own data to the shared model.

### USJ

`fromUsj(usj)` converts a document containing exactly one chapter. `fromUsjChapters(usj)` returns all chapters in document order. Both preserve verse labels, notes, supported paragraphs, poetry, headings, tables, words of Jesus, and generic character markers. Unsupported structural markers and malformed input throw `SourceError`.

```ts
import { fromUsj, type UsjNode } from "@bible-atlas/bible-core/adapters/usj";

const chapter: UsjNode = {
  type: "USJ",
  content: [
    { type: "book", code: "PSA" },
    { type: "chapter", number: "23" },
    { type: "para", marker: "q1", content: [{ type: "verse", number: "1" }, "Text"] },
  ],
};
const passage = fromUsj(chapter); // book "PSA", chapter 23, one poetry block
```

### Free Use Bible API

`fromFreeUseBible(input, wordData?)` converts an already retrieved standard-format chapter response into a `Passage`; it makes no network requests. The passage metadata contains the response's translation information, including language, text direction, and licence fields. The passage also includes headings, subtitles, line breaks, poetry, verse content, notes, and words of Jesus. Unsupported or malformed input throws `SourceError`. Word data is not yet supported: passing it as the second argument or embedding it in the response throws `SourceError`.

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

The [YouVersion passage API](https://developers.youversion.com/api/bibles) returns text or HTML, not USJ. This package does not provide a YouVersion HTML adapter. YouVersion's [display guide](https://developers.youversion.com/guides/display-bible-html) describes its HTML, styles, and attribution requirements.

## Annotations and text

`decorate(content, ranges)` splits text at half-open UTF-16 offsets over rendered text. Each resulting text node has an `annotations` array containing every overlapping range, ordered by start offset. It keeps the original range objects and their application-specific metadata. Notes and line breaks have zero width; links, emphasis, and other inline wrappers stay intact.

Callers must choose boundaries that do not split surrogate pairs or grapheme clusters. Helpers for validating multilingual text boundaries are a future addition.

```ts
import { decorate, inlineText, type Inline } from "@bible-atlas/bible-core/passage";

const content: Inline[] = [
  { kind: "text", text: "ab" },
  { kind: "link", href: "/x", children: [{ kind: "text", text: "cd" }] },
];
const result = decorate(content, [{ start: 1, end: 3, id: "highlight-1" }]);
// "b" and "c" carry the annotation; the link remains one node.
inlineText(content); // "abcd"
```

`inlineText(content)` returns rendered text from an inline tree, including text inside wrappers and excluding notes and line breaks.
