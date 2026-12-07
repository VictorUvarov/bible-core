# Roadmap

This page records the project's status, known limitations and planned work. Items are grouped by how much they matter for adoption by other developers.

## Status

Bible Core is pre-release (version 0.1.0). It is used by Bible Atlas through a vendored copy. It is licensed under MIT and is not yet published to npm.

| Area                        | Status                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Book metadata               | Stable. 66-book Protestant canon; custom canons supported.                            |
| USFM references             | Stable. Machine references only, such as `JHN.3.16-18`.                               |
| Verse selections            | New. Lists such as `1-3,5`.                                                           |
| Chapter navigation          | Stable for a fixed canon. Partial translations are not handled.                       |
| Passage model               | Stable. Guarantees are documented and checked by `validatePassage`.                   |
| USJ adapter                 | Stable for the supported markers. Other markers throw `SourceError`.                  |
| Free Use Bible adapter      | Stable. Verified on every chapter of BSB, KJV and ARBNAV. Word data is not supported. |
| React and Svelte components | Stable DOM contract with matching tests. Distributed as copy-in shadcn source.        |
| CI                          | GitHub Actions on Node 22 and 24.                                                     |

## Known limitations

- Reference parsing covers USFM machine references only. Human-typed references, such as "John 3:16" or "1 Jn 2:1-3", are not parsed.
- Book names are English. There are no localized aliases.
- Cross-chapter ranges, such as `GEN.1.1-2.3`, are not supported.
- Navigation assumes every book is present and chapters start at 1.
- Default verse bounds follow KJV versification.
- Word-level data (lemmas, Strong's numbers, morphology) is not modeled.
- The components require Tailwind and shadcn primitives.

## Required before external adoption

1. **Resolve the verse-count provenance.** The code is MIT-licensed; the bundled data still needs a decision. See the [data provenance notice](../packages/bible-core/docs/NOTICE.md).
2. **Publish to npm** under a scope that other projects are comfortable depending on. Git releases remain possible.
3. **Adopt Bible Core in Bible Atlas** through a release, not a vendored copy. See [Bible Atlas integration](./integrations/bible-atlas.md).
4. **Version the public API.** Adopt semantic versioning with a changelog. Breaking changes to `Passage` need a migration note.

## Valuable but not blocking

- Navigation over a translation's own book list, including missing books and first chapters other than 1. This is needed by Free Use Bible readers. See the [Seed Bible proposal](./integrations/seed-bible.md#2-what-needs-an-adapter).
- A human-typed reference parser with localized book names.
- Heading levels that fit the host page, for example a `headingLevel` prop.
- Small upstream pull requests to bible-api, listed in the [Seed Bible proposal](./integrations/seed-bible.md#6-independent-upstream-pull-requests).
- A hosted Svelte registry, so installation does not require building the registry.

## Future possibilities

- Word-level data in the Passage model, for interlinear and lexicon features.
- Cross-chapter ranges and multi-chapter passages.
- Alternative canons and versification mappings.
- A framework-independent CSS file for applications that do not use Tailwind.
- A `Passage`-based renderer path in `free-use-bible-api-react`.
