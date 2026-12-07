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

Applications keep ownership of commentaries, study notes, highlights storage, bookmarks, accounts, audio, search, devotional content, reading state and visual design. Bible Core provides hooks for these, such as highlight ranges and render props, but not the features.

Rules for moving code into Bible Core:

- It must be useful to more than one application, or to any reader of a public provider.
- It must not depend on an application's data, routes, translations or design.
- It must be possible to test it without a network or a browser.

Provider code belongs in an adapter only when the provider is public. An application's own storage format keeps its adapter in the application. Bible Atlas's `fromAtlasChapter` is an example.

## Packages

### `@bible-atlas/bible-core`

A library with no runtime dependencies and no workspace dependencies. It owns three concerns:

- **Canon and references.** Book metadata, KJV chapter and verse counts, and functions that parse and validate USFM and OSIS references.
- **Passage model.** The `Passage`, `Block`, `VerseSegment`, and `Inline` types, plus helpers that flatten and annotate inline content.
- **Source adapters.** Functions that convert already-loaded USJ and Free Use Bible API data into a `Passage`.

### `@bible-atlas/ui-svelte`

A private SvelteKit app with a shadcn-svelte registry and an invented-text demo. It depends on Bible Core through `workspace:*` for passage types and decoration. `BibleText` decorates a passage once and renders it through recursive `BibleInlines`; `BibleFootnote` uses the upstream popover. `BibleTextSkeleton` is a separate registry item using the upstream skeleton.

Apps install copied source with the shadcn CLI, which rewrites primitive and utility imports to their aliases. Selection text and verse-relative UTF-16 offsets are checked by SSR tests. Registry JSON is generated separately into gitignored `static/r/`. The root build, typecheck and test commands include this app; pack and Git release checks remain specific to Bible Core. See the [UI package README](../packages/ui-svelte/README.md) for props, the DOM contract and installation.

### `@bible-atlas/ui-react`

A private Vite + React 19 app and shadcn GitHub source registry. It depends on Bible Core through `workspace:*` for passage types and decoration, and renders the same DOM and verse-relative UTF-16 offset contract as the Svelte registry. Source lives under `src/registry/bible-text/`; the demo uses invented text. `BibleText`, `BibleInlines` and `BibleTextSkeleton` are server-first; only `BibleFootnote` is a client boundary, accepting a label and rendered children.

The repository-root `registry.json` defines the text and standalone skeleton items. Consumers install copied files with `owner/repo/item#ref`, pinning a tag or full SHA. The CLI rewrites primitive and utility aliases and merges the zero-specificity global styles from the item's CSS. There is no hosted registry or committed generated JSON. Root build, typecheck, lint, format and test commands cover the app; pack and Git release tooling still cover only Bible Core. See the [React package README](../packages/ui-react/README.md) for render props, RSC usage, installation and the verified local consumer trial.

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
- `Passage.translation` holds the translation's ID, name, language and direction when the source identifies them.
- Other source-specific details, such as the Free Use Bible license record, travel in `Passage.metadata`.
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

Callers load data themselves and pass it to an adapter. Adapters validate it at runtime and throw `SourceError` with a source `path` when it is malformed or unsupported. Applications then render the passage, optionally after calling `decorate` to attach highlight or search ranges to the text.

Reference validation is a separate path. `validateUsfmRef` and `parseUsfmRef` check a string such as `JHN.3.16-18` against a `ReferenceConfig` (a canon plus chapter verse counts), defaulting to `BOOKS` and `CHAPTER_VERSE_COUNTS`.

## External data sources

| Source                                                                                  | Used for                                     | Notes                                                          |
| --------------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------- |
| [Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata) | Original origin of the KJV verse count table | Identified by the project as CC BY-SA 4.0                      |
| [eBible eng-kjv2006 USFM](https://ebible.org/Scriptures/eng-kjv2006_usfm.zip)           | Independent check of the verse counts        | Run through `packages/bible-core/scripts/check-kjv-counts.mjs` |
| USJ documents                                                                           | Adapter input                                | Supplied by the caller                                         |
| Free Use Bible API chapter responses                                                    | Adapter input                                | Supplied by the caller, no network access in the package       |

The [data provenance notice](../packages/bible-core/docs/NOTICE.md) is the authoritative statement about these sources and the unresolved distribution rights.

## Build and release architecture

- **Build.** `tsc` compiles `src` to `dist` using `tsconfig.build.json`. A script then rewrites `.ts` import specifiers in the generated declarations to `.js`. Source files import siblings with explicit `.ts` extensions.
- **Release tree.** `scripts/release-tree.mjs` packs the package with `pnpm pack`, extracts the archive, removes `scripts` and `devDependencies` from the manifest, and verifies the result. The output is a standalone directory that can be committed to a release repository or branch.
- **Distribution.** Consumers install that release from Git. See [Releasing](./guides/releasing.md).
- **Specification.** `openspec/specs/package-workspace/spec.md` records the workspace requirements the tooling is meant to satisfy.

## Tooling

| Tool               | Role                                 |
| ------------------ | ------------------------------------ |
| pnpm               | Workspace and package manager        |
| TypeScript (`tsc`) | Type checking and declaration build  |
| Vite+ (`vp`)       | Formatting, linting, and test runner |
| Fallow             | Static analysis of the codebase      |

Commands for each tool are in the [development guide](./development.md).
