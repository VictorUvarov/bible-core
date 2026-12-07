## Why

bible-atlas renders scripture with its own `ChapterText`, `VerseMarkupText`, `FootnoteMarker` and `ChapterSkeleton` components. These convert Atlas markup inline and are tied to app state, so the rendering cannot be reused or tested on its own. Bible Core now has `decoratePassage` and `verseText`, which give a verse-level offset basis across segments. With those in place, the rendering can move into this repository as copy-in components that bible-atlas installs with `shadcn-svelte add`.

## What Changes

- Add a workspace package `packages/ui-svelte` (`@bible-atlas/ui-svelte`). It is a private SvelteKit app that hosts a shadcn-svelte registry and a demo page. It is not packed or Git-released like Bible Core.
- Add a `bible-text` registry item with four components:
  - `BibleText` renders a Bible Core `Passage`: headings, paragraphs, poetry, tables, line breaks, verse bridges, footnotes, entity links, words of Jesus and highlights.
  - `BibleInlines` renders the inline content of one verse.
  - `BibleFootnote` is an icon trigger that opens the note in a popover.
  - `BibleTextSkeleton` is a loading placeholder, distributed as its own `bible-text-skeleton` item.
- The components keep the DOM contract bible-atlas relies on: `span[data-verse][data-verses]`, `#vN` and `#pvN` IDs, the verse-number anchor, `mark[data-hl-id]`, `a[data-entity-link]` and `.wj`. Verse text nodes must join up to exactly `verseText`.
- The host app injects all localised strings, link URL transforms, highlight data, language and direction through props and snippets. The components import nothing app-specific.
- Add `registry.json` and a `registry:build` script that emits `static/r/<item>.json`. Use the upstream shadcn `popover` and `skeleton` primitives as registry dependencies.
- Add tests that render the components and check the DOM contract and the text-offset invariant. Wire the package into the root `build`, `typecheck`, `lint`, `format` and `test` commands.
- Pin all `package.json` dependencies to exact versions.

## Capabilities

### New Capabilities

- `bible-text-registry`: copy-in Svelte components that render Bible Core passages and are distributed as a shadcn-svelte registry. Covers the rendering behaviour, the DOM and offset contract, host injection points, and how the registry is built and installed.

### Modified Capabilities

None. `package-workspace` already allows additional packages under `packages/` and root checks that cover them. The Git release tooling stays specific to Bible Core.

## Impact

- New: `packages/ui-svelte/`, which already holds a scaffold, draft component files from an interrupted run, upstream `popover` and `skeleton` primitives, and `components.json`. It also needs a demo, tests and a registry config.
- `pnpm-lock.yaml` gains the SvelteKit, Tailwind, bits-ui, lucide, shadcn-svelte and happy-dom dev dependencies.
- The root `pnpm run build`, `typecheck` and `test` commands now also run the UI package.
- No change to Bible Core's public API. The components depend on `decoratePassage`, `verseText` and `inlineText`.
- bible-atlas (separate repository, not changed here) will need to point its `components.json` aliases at the `#lib` paths it uses, and install Bible Core from its Git release before adopting the items.
