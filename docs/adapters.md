# Adapter development

One provider's data is converted into a [`Passage`](./passage-model.md) by an adapter. Provider-specific code is isolated there. The same components and utilities are used for every provider.

## What an adapter owns

An adapter is responsible for:

- Mapping the provider's chapter format into blocks, verse segments and inlines.
- Mapping the provider's book identifier into `passage.book`, normally a USFM code.
- Copying translation details into `passage.translation`, and the full provider record into `passage.metadata` when it is useful.
- Rejecting content it cannot represent by throwing `SourceError` with a path.

Data is not fetched by adapters. Loading, caching, retries and authentication are handled by the application or provider SDK. Adapters can be tested synchronously with fixtures.

| Adapter            | Input                                    | Import path                                       |
| ------------------ | ---------------------------------------- | ------------------------------------------------- |
| `fromUsj`          | A USJ document with one chapter          | `@bible-atlas/bible-core/adapters/usj`            |
| `fromUsjChapters`  | A USJ document with one or more chapters | `@bible-atlas/bible-core/adapters/usj`            |
| `fromFreeUseBible` | A Free Use Bible API chapter response    | `@bible-atlas/bible-core/adapters/free-use-bible` |

## Use an adapter

Load the data yourself, then pass it to the adapter. Catch `SourceError` to report unsupported content.

```ts
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { SourceError, type Passage } from "@bible-atlas/bible-core/passage";

async function loadChapter(translation: string, book: string, chapter: number): Promise<Passage> {
  const response = await fetch(
    `https://bible.helloao.org/api/${translation}/${book}/${chapter}.json`,
  );
  if (!response.ok) throw new Error(`Chapter request failed: ${response.status}`);

  try {
    return fromFreeUseBible(await response.json());
  } catch (error) {
    if (error instanceof SourceError) console.error(error.path, error.message);
    throw error;
  }
}
```

To keep source character offsets while inferring display spaces, pass the presentation policy:

```ts
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";

declare const chapter: unknown;
const passage = fromFreeUseBible(chapter, undefined, { noteSpacing: "presentation" });
```

Inferred spaces are emitted as zero-width `space` inlines. Render them as one space and exclude them from offset text. The default `"restore"` and opt-in `"literal"` policies are unchanged. The rules and separator interaction are described in [Free Use Bible text policies](./passage-model.md#free-use-bible-text-policies).

Provider errors, such as a 404, are handled before the adapter is called. An error body passed to an adapter is rejected with `SourceError`.

## Write an adapter

1. Accept `unknown` and validate at runtime. Provider responses are untrusted input.
2. Build blocks in document order. Start a new block for each paragraph, poetry line or heading.
3. Give the first segment of each verse `start: true`. Give later segments of the same verse `start: false`. Reject a repeated verse start, or a verse already covered by another verse's bridge, with a `SourceError` at the source's verse number.
4. Map known character styles to `wj`, `em` or `char`. Keep the source marker in `marker`.
5. Represent footnotes as `note` inlines at their position in the text. Notes have zero width.
6. Throw `SourceError(message, path, marker?)` for anything else. Do not drop content silently.
7. Fill `passage.translation` when the source identifies the translation.

Keep provider types out of the passage. If a field has no typed home, put it in `attributes` or `metadata`.

An application's stored data is converted by its own adapter. Adapters are included in Bible Core only for public providers used by more than one application.

## Conformance tests

All adapters are held to the same rules. The shared suite is [`conformance.test.ts`](../packages/bible-core/src/adapters/conformance.test.ts). Each fixture is checked for:

| Check              | Requirement                                                                           |
| ------------------ | ------------------------------------------------------------------------------------- |
| Guarantees         | `validatePassage` returns no issues.                                                  |
| Book and chapter   | The book is resolved in the fixture canon; the chapter is checked against the source. |
| Reference validity | Every verse satisfies the fixture numbering policy, with KJV bounds as the default.   |
| Text preservation  | `verseText` equals verse text read independently of the adapter.                      |
| Structure          | Expected paragraphs, poetry, headings and inline kinds are present.                   |
| Footnotes          | One `note` is included per source footnote reference.                                 |
| Direction          | `translation.direction` matches the source.                                           |
| Purity             | The input object is not mutated.                                                      |
| Invalid input      | Malformed input and provider error bodies are rejected with a located `SourceError`.  |

To add an adapter, add an entry to `ADAPTERS` in that file. Supply a converter, a function that reads verse text straight from the source, a footnote counter, fixtures and invalid inputs.

### Fixture numbering

Omit `numbering` to use the default Protestant canon and KJV bounds. For positive canonical references, supply a `ReferenceConfig`:

```ts
import { BOOKS } from "../books.ts";

numbering: {
  kind: "canonical",
  config: {
    canon: BOOKS,
    chapterVerseCounts: { Ps: Array.from({ length: 150 }, () => 7) },
  },
},
```

This synthetic example allows verses 1–7 in each Psalm. The counts are keyed by OSIS book code. The fixture book is resolved in the supplied canon.

For source numbering such as verse 0, declare the complete expected list in source order:

```ts
numbering: { kind: "source", expectedVerses: [0, 1, 2] },
```

Declare this list independently of adapter output and the text oracle. Missing, extra or reordered verse starts fail the check. Continuation segments do not add another number. The public `validateUsfmRef` parser still rejects verse 0, even with a custom configuration.

Structural `validatePassage` checks run for every fixture in a separate test. Neither numbering mode bypasses those checks or the independent text oracle. Synthetic examples for both modes are included alongside the real fixtures in the shared suite.

### Fixtures

Use real provider data whenever its license allows redistribution. Record its source and license in the [data provenance notice](../packages/bible-core/docs/NOTICE.md). Fixtures are not included in the package archive.

The Free Use Bible fixtures include API responses with public-domain and separately licensed text. Their terms are recorded in the [data provenance notice](../packages/bible-core/docs/NOTICE.md).

| Fixture               | Covers                                                    |
| --------------------- | --------------------------------------------------------- |
| `bsb-jhn-3.json`      | Prose, section headings, paragraph breaks, words of Jesus |
| `bsb-psa-23.json`     | Poetry, a descriptive title inside verse 1, a footnote    |
| `bsb-luk-2.json`      | Poetry embedded in prose                                  |
| `arb-vdv-psa-23.json` | Right-to-left text and a Hebrew subtitle                  |
| `tam-irv-gen-1.json`  | Tamil text under CC BY-SA 4.0                             |
| `ukr-pan-gen-25.json` | Ukrainian text in the public domain                       |

Each fixture is paired with the same chapter in the API's plain-text format (`.simple.json`). Default text preservation is checked against that provider-produced oracle with provider newlines removed. Actual passage text is compared unchanged. Exact option tests compare unchanged actual text against the simple oracle with newlines changed to spaces. Literal-mode tests use explicit expected text. Presentation-mode text is compared with raw strings and `.text` parts from every bundled standard-format fixture, without separators. The options are described in [Free Use Bible text policies](./passage-model.md#free-use-bible-text-policies).

When an adapter fails on real data, add the smallest real chapter that reproduces it.

## Checking a whole translation

Representative chapters are covered by fixtures. Before releasing an adapter change, run it over complete translations as well. Each translation is offered as a single file at `/api/<translation>/complete.json`. Convert every chapter and run `validatePassage` on the result. Compare verse text with `/api/<translation>/complete.simple.json` (the link is in each translation's `simpleCompleteTranslationApiLink`). Two bugs were found by these checks. BSB descriptive titles were rejected in 117 Psalms. Words separated only by a footnote marker were run together.
