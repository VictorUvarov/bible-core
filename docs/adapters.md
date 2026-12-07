# Adapter development

An adapter converts one provider's data into a [`Passage`](./passage-model.md). It is the only provider-specific code a reader needs. Components and utilities work the same way for every provider.

## What an adapter owns

An adapter is responsible for:

- Mapping the provider's chapter format into blocks, verse segments and inlines.
- Mapping the provider's book identifier into `passage.book`, normally a USFM code.
- Copying translation details into `passage.translation`, and the full provider record into `passage.metadata` when it is useful.
- Rejecting content it cannot represent by throwing `SourceError` with a path.

An adapter does not fetch data. Loading, caching, retries and authentication stay in the application or the provider's SDK. This keeps adapters pure, synchronous and easy to test with fixtures.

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

Provider errors, such as a 404, are handled before the adapter is called. An error body passed to an adapter is rejected with `SourceError`.

## Write an adapter

1. Accept `unknown` and validate at runtime. Provider responses are untrusted input.
2. Build blocks in document order. Start a new block for each paragraph, poetry line or heading.
3. Give the first segment of each verse `start: true`. Give later segments of the same verse `start: false`.
4. Map known character styles to `wj`, `em` or `char`. Keep the source marker in `marker`.
5. Represent footnotes as `note` inlines at their position in the text. Notes have zero width.
6. Throw `SourceError(message, path, marker?)` for anything else. Do not drop content silently.
7. Fill `passage.translation` when the source identifies the translation.

Keep provider types out of the passage. If a field has no typed home, put it in `attributes` or `metadata`.

Bible Atlas keeps its own adapter for its stored markup. That adapter lives in the application, because the markup is application-specific. An adapter belongs in Bible Core only when the provider is public and used by more than one application.

## Conformance tests

All adapters are held to the same rules. The shared suite is [`conformance.test.ts`](../packages/bible-core/src/adapters/conformance.test.ts). For each fixture it checks:

| Check              | Requirement                                                              |
| ------------------ | ------------------------------------------------------------------------ |
| Guarantees         | `validatePassage` returns no issues.                                     |
| Book and chapter   | The book resolves with `bookByUsfm`, and the chapter matches the source. |
| Reference validity | Every verse forms a valid USFM reference against the default canon.      |
| Text preservation  | `verseText` equals verse text read independently of the adapter.         |
| Structure          | Expected paragraphs, poetry, headings and inline kinds are present.      |
| Footnotes          | The passage has one `note` per footnote reference in the source.         |
| Direction          | `translation.direction` matches the source.                              |
| Purity             | The input object is not mutated.                                         |
| Invalid input      | Malformed input and provider error bodies throw a located `SourceError`. |

To add an adapter, add an entry to `ADAPTERS` in that file. Supply a converter, a function that reads verse text straight from the source, a footnote counter, fixtures and invalid inputs.

### Fixtures

Use real provider data whenever its license allows redistribution. Record its source and license in the [data provenance notice](../packages/bible-core/docs/NOTICE.md). Fixtures are not included in the package archive.

The Free Use Bible fixtures are real API responses for translations the API reports as public domain:

| Fixture               | Covers                                                    |
| --------------------- | --------------------------------------------------------- |
| `bsb-jhn-3.json`      | Prose, section headings, paragraph breaks, words of Jesus |
| `bsb-psa-23.json`     | Poetry, a descriptive title inside verse 1, a footnote    |
| `bsb-luk-2.json`      | Poetry embedded in prose                                  |
| `arb-vdv-psa-23.json` | Right-to-left text and a Hebrew subtitle                  |

Each fixture has a `.simple.json` partner: the same chapter in the API's plain-text format. It is the oracle for text preservation. It was produced by the provider, not by Bible Core, so the test does not repeat the adapter's own logic.

When an adapter fails on real data, add the smallest real chapter that reproduces it.

## Checking a whole translation

Fixtures cover representative chapters. Before releasing an adapter change, run it over complete translations as well. The Free Use Bible API offers each translation as a single file at `/api/<translation>/complete.json`. Convert every chapter and run `validatePassage` on the result. Compare verse text with `/api/<translation>/complete.simple.json` (the link is in each translation's `simpleCompleteTranslationApiLink`). These checks found two bugs: BSB descriptive titles were rejected in 117 Psalms, and words separated only by a footnote marker were run together.
