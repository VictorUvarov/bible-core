# Architecture

## Overview

Bible Core is a monorepo that holds `@bible-atlas/bible-core`, `@bible-atlas/ui-svelte` and `@bible-atlas/ui-react`.

```text
.
├── packages/
│   ├── bible-core/        @bible-atlas/bible-core
│   │   ├── src/           library source, colocated tests, fixtures
│   │   ├── scripts/       build, pack, and consumer verification scripts
│   │   └── docs/          API reference and data provenance notice
│   ├── ui-svelte/         private SvelteKit demo and copy-in component registry
│   └── ui-react/          private Vite React demo and GitHub source registry
├── registry.json          React shadcn registry, repository-relative source paths
├── scripts/               release tree generator and its tests
├── openspec/              workspace specification and archived change records
├── package.json           root scripts and shared dev dependencies
├── tsconfig.json          shared TypeScript options
└── vite.config.ts         shared test configuration
```

## Package boundaries

Bible Core is split into four layers. Each layer depends only on the layers above it in this table.

| Layer                | Location                                  | Owns                                                                                                                                   | Does not own                          |
| -------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Core utilities       | `packages/bible-core/src/*.ts`            | Canon and book metadata, references, verse selections, navigation, the `Passage` model, text and annotation helpers, `validatePassage` | Fetching, rendering, provider formats |
| Provider adapters    | `packages/bible-core/src/adapters/`       | Mapping one provider's format into a `Passage`, provider identifiers, translation details                                              | Fetching, caching, retries, auth      |
| Framework components | `packages/ui-react`, `packages/ui-svelte` | Rendering a `Passage`, the DOM and offset contract, accessibility, styling hooks                                                       | Data loading, state, persistence      |
| Application          | Consumer code                             | Everything else                                                                                                                        |                                       |

Commentaries, study notes, highlights storage and bookmarks are managed by applications. Accounts, audio, search, devotionals, reading state and design are also managed there. Highlight ranges and render props are provided by Bible Core as integration hooks.

Rules for moving code into Bible Core:

- It must be useful to more than one application, or to any reader of a public provider.
- It must not depend on an application's data, routes, translations or design.
- It must be possible to test it without a network or a browser.

Provider code belongs in an adapter only when the provider is public. An application's storage adapter is kept in the application. Bible Atlas's `fromAtlasChapter` is an example.

## Packages

### `@bible-atlas/bible-core`

A library with no runtime dependencies and no workspace dependencies. It owns three concerns:

- **Canon and references.** Book metadata, KJV chapter and verse counts, and functions that parse and validate USFM and OSIS references.
- **Passage model.** The `Passage`, `Block`, `VerseSegment`, and `Inline` types, plus helpers that flatten and annotate inline content.
- **Source adapters.** Functions that convert already-loaded USJ and Free Use Bible API data into a `Passage`.

### `@bible-atlas/ui-svelte`

A private SvelteKit app with a shadcn-svelte registry and an invented-text demo. Bible Core is linked through `workspace:*` for passage types and decoration. Each passage is decorated once by `BibleText` and rendered through recursive `BibleInlines`. Footnotes are rendered with the upstream popover. `BibleTextSkeleton` is a separate registry item using the upstream skeleton.

Copied source is installed with the shadcn CLI. Primitive and utility imports are rewritten to application aliases. Selection text and verse-relative UTF-16 offsets are checked by SSR tests. Registry JSON is generated separately into gitignored `static/r/`. This app is included in root build, typecheck and test commands. Pack and Git release checks are limited to Bible Core. See the [UI package README](../packages/ui-svelte/README.md) for props, the DOM contract and installation.

### `@bible-atlas/ui-react`

A private Vite + React 19 app and shadcn GitHub source registry. Bible Core is linked through `workspace:*` for passage types and decoration. The same DOM and UTF-16 offset contract is used by both registries. Source is kept under `src/registry/bible-text/`. Invented text is used in the demo. `BibleText`, `BibleInlines` and `BibleTextSkeleton` are server-first; only `BibleFootnote` is a client boundary, accepting a label and rendered children.

The text and standalone skeleton items are defined in the root `registry.json`. Copied files are installed with `owner/repo/item#ref`, pinned to a tag or full SHA. Primitive and utility aliases are rewritten by the CLI. Zero-specificity global styles are merged from the item's CSS. There is no hosted registry or committed generated JSON. The app is covered by root build, typecheck, lint, format and test commands. Pack and Git release tooling is limited to Bible Core. See the [React package README](../packages/ui-react/README.md) for render props, RSC usage, installation and the verified local consumer trial.

## Module structure

Each module in `packages/bible-core/src` maps to a package export.

```mermaid
graph TD
  books["books.ts<br/>books, lookups, verse counts"]
  counts["chapterVerseCounts.ts<br/>KJV verse counts"]
  refs["refs.ts<br/>USFM/OSIS, navigation"]
  passage["passage.ts<br/>passage model, decorate, SourceError"]
  usj["adapters/usj.ts"]
  fub["adapters/freeUseBible.ts"]
  index["index.ts<br/>re-exports all modules"]

  books --> counts
  refs --> books
  usj --> passage
  fub --> passage
  index --> books
  index --> refs
  index --> passage
  index --> usj
  index --> fub
```

Arrows point from a module to the module it imports. `chapterVerseCounts.ts` is re-exported by `books.ts` and has no public subpath of its own. Adapters depend only on the passage model, so a new adapter does not touch books or references. The `package.json` `exports` map defines the public subpaths: `.`, `./books`, `./refs`, `./passage`, `./adapters/usj`, and `./adapters/free-use-bible`.

## Data model

A `Passage` is one chapter of scripture in a source-independent form.

```text
Passage { book, chapter, blocks[], translation?, metadata? }
└── Block (kind: heading | para | poetry | table | lineBreak)
    └── VerseSegment { verse, start, content: Inline[], identity? }
        └── Inline (kind: text | em | link | wj | char | break | note)
```

- A verse that spans several blocks has one `VerseSegment` per block, and only the first has `start: true`.
- `InlineTree<Leaf>` shares the container nodes between `Inline` and `DecoratedInline<T>`, so `decorate` can return the same tree shape with annotated text leaves.
- Translation ID, name, language and direction are kept in `Passage.translation` when supplied.
- Other source-specific details, such as the Free Use Bible license record, are kept in `Passage.metadata`.
- The full guarantees are in [Passage model](./passage-model.md).

## Data flow

```mermaid
graph LR
  usjdoc["USJ document"] --> fromUsj
  fub["Free Use Bible chapter response"] --> fromFreeUseBible
  fromUsj --> p["Passage"]
  fromFreeUseBible --> p
  p --> decorate
  p --> inlineText
  p --> app["Application renderer"]
  decorate --> app
```

Data is loaded by callers and passed to an adapter. It is validated at runtime. Malformed or unsupported input is rejected with a located `SourceError`. The passage is then rendered by the application. Highlight or search ranges can first be attached with `decorate`.

Reference validation is a separate path. A string such as `JHN.3.16-18` is checked by `validateUsfmRef` and `parseUsfmRef`. Bounds are supplied through `ReferenceConfig`, a canon and chapter verse counts. `BOOKS` and `CHAPTER_VERSE_COUNTS` are used by default.

## External data sources

| Source                                                                                  | Used for                                     | Notes                                                          |
| --------------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------- |
| [Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata) | Original origin of the KJV verse count table | Identified by the project as CC BY-SA 4.0                      |
| [eBible eng-kjv2006 USFM](https://ebible.org/Scriptures/eng-kjv2006_usfm.zip)           | Independent check of the verse counts        | Run through `packages/bible-core/scripts/check-kjv-counts.mjs` |
| USJ documents                                                                           | Adapter input                                | Supplied by the caller                                         |
| Free Use Bible API chapter responses                                                    | Adapter input                                | Supplied by the caller, no network access in the package       |

The [data provenance notice](../packages/bible-core/docs/NOTICE.md) is the authoritative statement about these sources and the unresolved distribution rights.

## Build and release architecture

- **Build.** Core `src` is compiled to `dist` by `tsc` using `tsconfig.build.json`. Declaration import specifiers are then rewritten from `.ts` to `.js`. Explicit `.ts` extensions are used for sibling imports in core source.
- **Release tree.** The package is packed and extracted by `scripts/release-tree.mjs`. Scripts and development dependencies are removed from the manifest. The result is verified as a standalone release directory.
- **Distribution.** That release is installed from Git. See [Releasing](./guides/releasing.md).
- **Specification.** Workspace requirements are recorded in `openspec/specs/package-workspace/spec.md`.

## Tooling

| Tool               | Role                                 |
| ------------------ | ------------------------------------ |
| pnpm               | Workspace and package manager        |
| TypeScript (`tsc`) | Type checking and declaration build  |
| Vite+ (`vp`)       | Formatting, linting, and test runner |
| Fallow             | Static analysis of the codebase      |

Commands for each tool are in the [development guide](./development.md).
