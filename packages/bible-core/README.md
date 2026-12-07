# @bible-atlas/bible-core

Book metadata, reference helpers, a passage model, and source adapters for Bible applications. The package is ESM-only, ships TypeScript declarations, and has no runtime dependencies.

Before sharing or redistributing this package, read [docs/NOTICE.md](./docs/NOTICE.md) for data provenance and unresolved distribution rights.

## Installation

The package is not published to npm. Install a maintainer-provided standalone release from Git, replacing the placeholder URL and ref:

```sh
pnpm add 'git+https://github.com/OWNER/BIBLE-CORE-RELEASE.git#<tag-or-sha>'
```

Pin an immutable tag or full commit SHA. The repository root at that ref must contain the built package (`dist`, `README.md`, `docs`). A monorepo source branch is not an installable release, and consumers need no build step.

Requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0`.

## Entry points

Every export is available from the root entry point. Subpaths expose one module each.

| Import path                                       | Contents                                                    |
| ------------------------------------------------- | ----------------------------------------------------------- |
| `@bible-atlas/bible-core`                         | Everything below                                            |
| `@bible-atlas/bible-core/books`                   | `BOOKS`, book lookups, `CHAPTER_VERSE_COUNTS`               |
| `@bible-atlas/bible-core/refs`                    | USFM and OSIS helpers, verse selections, chapter navigation |
| `@bible-atlas/bible-core/passage`                 | Passage types, `decorate`, `inlineText`, `validatePassage`  |
| `@bible-atlas/bible-core/adapters/usj`            | `fromUsj`, `fromUsjChapters`                                |
| `@bible-atlas/bible-core/adapters/free-use-bible` | `fromFreeUseBible`                                          |

The full signatures, types, and edge cases are in the [API reference](./docs/API.md).

## Usage

### Books and references

`BOOKS` lists the 66 books of the default Protestant canon in order. `CHAPTER_VERSE_COUNTS` holds KJV verse counts keyed by OSIS code. Reference functions default to this canon and these counts, and accept a `ReferenceConfig` for other versification.

```ts
import {
  adjacentChapters,
  parsePassage,
  parseUsfmRef,
  resolveBook,
  validateUsfmRef,
} from "@bible-atlas/bible-core";

resolveBook("1-samuel")?.usfm; // "1SA"
parseUsfmRef("jhn.3.16-18"); // { book: "JHN", chapter: 3, verse: 16, verseEnd: 18 }
validateUsfmRef("JHN.3.37"); // { ok: false, reason: "out-of-range" }
adjacentChapters("John", 21).next?.osis; // "Acts"
parsePassage("3-5", 31); // { ok: true, from: 3, to: 5 }
```

The defaults describe KJV versification, not the bounds of every translation. Supply the canon and chapter counts for the translation you validate against.

### Passage model

A `Passage` has a `book` code, a `chapter` number, ordered `blocks` (headings, paragraphs, poetry, tables, line breaks), and optional `metadata`. Verse text lives in `VerseSegment` values whose `content` is an `Inline[]` tree. A renderer walks the tree and chooses its own markup; the package does not generate or sanitize HTML.

### Source adapters

Adapters convert data you have already loaded. They make no network requests, accept `unknown`, and throw `SourceError` with a `path` (and sometimes a `marker`) when input is malformed or unsupported.

```ts
import { fromUsj, SourceError, type UsjNode } from "@bible-atlas/bible-core";

const document: UsjNode = {
  type: "USJ",
  content: [
    { type: "book", code: "PSA" },
    { type: "chapter", number: "23" },
    { type: "para", marker: "q1", content: [{ type: "verse", number: "1" }, "Text"] },
  ],
};

try {
  const passage = fromUsj(document); // book "PSA", chapter 23, one poetry block
} catch (error) {
  if (error instanceof SourceError) console.error(error.path, error.marker, error.message);
  else throw error;
}
```

`fromFreeUseBible(input)` converts a standard-format chapter response from the Free Use Bible API. It sets `passage.translation` (ID, name, language and direction) and copies the full translation record, including license fields, into `passage.metadata.translation`. Word data is not supported and throws `SourceError`. The package has no adapter for YouVersion HTML. See the [API reference](./docs/API.md#free-use-bible) for the accepted input.

### Annotations and text

`decorate(content, ranges)` splits text at half-open UTF-16 offsets and records every overlapping range on each text leaf. `inlineText(content)` returns the rendered text of an inline tree.

```ts
import { decorate, inlineText, type Inline } from "@bible-atlas/bible-core";

const content: Inline[] = [
  { kind: "text", text: "ab" },
  { kind: "link", href: "/x", children: [{ kind: "text", text: "cd" }] },
];

inlineText(content); // "abcd"
decorate(content, [{ start: 1, end: 3, id: "highlight-1" }]);
// "b" and "c" carry the annotation; the link stays one node.
```

Callers must choose offsets that do not split surrogate pairs or grapheme clusters.

## Known limitations

- Book lookup does not normalize Unicode or accept localized aliases. Default names are English.
- Word-level data from the Free Use Bible API is not supported.
- `passage.translation.language` uses the source's code system, such as ISO 639-3. Convert it to a BCP 47 tag before using it as an HTML `lang` value.
- Reference parsing covers USFM machine references only, such as `JHN.3.16`. Human-typed references are not parsed.

## Scope

The package contains no application code. The Bible Atlas application keeps its own adapter for its stored markup, and other applications can convert their data to the shared `Passage` model in the same way.
