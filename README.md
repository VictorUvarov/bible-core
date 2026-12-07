<p align="center">
  <img src="./assets/images/logo.png" alt="Bible Core logo" width="480" />
</p>

# Bible Core

Building blocks for Bible applications: book metadata, reference parsing and validation, a source-independent passage model, and adapters that convert scripture data into that model.

## What it provides

- Metadata for the 66 books of the default Protestant canon, with lookups by USFM code, OSIS abbreviation, name, or slug.
- USFM and OSIS reference helpers, KJV chapter and verse bounds, and chapter navigation.
- A typed `Passage` model with verses, poetry, headings, tables, notes, and inline content.
- Adapters for USJ documents and Free Use Bible API chapter responses.
- Text helpers for flattening inline content and attaching annotation ranges.

## Packages

| Package                                                | Name                      | Purpose                                                            |
| ------------------------------------------------------ | ------------------------- | ------------------------------------------------------------------ |
| [`packages/bible-core`](./packages/bible-core)         | `@bible-atlas/bible-core` | Book metadata, references, passage model, and source adapters      |
| [`packages/ui-svelte`](./packages/ui-svelte/README.md) | `@bible-atlas/ui-svelte`  | Copy-in Svelte passage components, demo, and shadcn registry       |
| [`packages/ui-react`](./packages/ui-react/README.md)   | `@bible-atlas/ui-react`   | Copy-in React passage components, demo, and shadcn GitHub registry |

## Example

```ts
import { fromUsj, parseUsfmRef, resolveBook } from "@bible-atlas/bible-core";

resolveBook("1 Samuel")?.usfm; // "1SA"
parseUsfmRef("jhn.3.16-18"); // { book: "JHN", chapter: 3, verse: 16, verseEnd: 18 }

const passage = fromUsj({
  type: "USJ",
  content: [
    { type: "book", code: "PSA" },
    { type: "chapter", number: "23" },
    { type: "para", marker: "q1", content: [{ type: "verse", number: "1" }, "Text"] },
  ],
});
passage.blocks[0]?.kind; // "poetry"
```

## Installation

The package is private and is not published to npm. Consumers install a standalone release from Git. See the [package README](./packages/bible-core/README.md#installation) for the command and the [releasing guide](./docs/guides/releasing.md) for how releases are produced.

## Documentation

- [Documentation index](./docs/README.md)
- [Package README and API reference](./packages/bible-core/README.md)
- [Architecture](./docs/architecture.md)
- [Development guide](./docs/development.md)
- [Contributing](./CONTRIBUTING.md)

## License and attribution

The repository has no license file yet. The package bundles KJV verse counts and tests against adapted scripture excerpts whose distribution rights are not fully resolved. Read the [data provenance notice](./packages/bible-core/docs/NOTICE.md) before sharing or redistributing any part of this repository.
