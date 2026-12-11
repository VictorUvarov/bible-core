# @bible-atlas/ui-react

Copy-in React 19 components for Bible Core passages, distributed through a shadcn GitHub source registry. Registry source and an invented-text demo are provided by this private Vite app. Installed source is owned by the application. Bible Core's Git release and pack tooling is kept separate.

## Components and props

| Component           | Props and defaults                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BibleText`         | Required `passage`; optional `segmentProps`, `renderVerseNumber`, `onVerseClick`, `highlights: ReadonlyMap<number, readonly T[]>`, `idPrefix="v"`, `verseHref` (defaults to `#vN`), `verseLabel` (number or bridge range), `verseAriaLabel` (English verse label), `renderHeading`, and article attributes including `lang`, `dir` and `className` |
| `BibleInlines`      | Required plain or decorated `content`; `red=false` carries words-of-Jesus styling into a standalone inline tree                                                                                                                                                                                                                                    |
| `BibleFootnote`     | Required rendered `children`; `label="Footnote"`; icon-only trigger and portaled popover                                                                                                                                                                                                                                                           |
| `BibleTextSkeleton` | `label="Loading chapter"`; optional `srLabel` adds screen-reader text; fixed layout with busy/polite semantics                                                                                                                                                                                                                                     |

`BibleText` and `BibleInlines` share `links=true`, `linkHref` (identity), `highlightLabel` (English default), `footnoteLabel="Footnote"`, `renderMark`, `renderNote` and `renderLink`. `BibleHighlight` has `id`, `start`, `end`, optional `color` and `hasNote`. Host annotation fields are preserved in labels and render props. See [shared types](../bible-text/src/types.ts).

| Svelte snippet | React render prop                              |
| -------------- | ---------------------------------------------- |
| `heading`      | `renderHeading(block)`                         |
| `mark`         | `renderMark(annotations, children: ReactNode)` |
| `note`         | `renderNote(note)`                             |
| `link`         | `renderLink(href, children: ReactNode)`        |

Render props return `ReactNode` and must preserve the text and markup needed by the host. Unlike Svelte's `BibleFootnote({ note, label, options })`, React's footnote takes only `label` and rendered `children`. `BibleInlines` renders default note content before the client boundary with the host's `links`, `linkHref`, `renderLink` and `footnoteLabel`. Note overrides are not recursively applied inside default notes; unannotated note content does not receive mark options.

Styling hooks, shared props and accessibility notes for both frameworks are in [Component customization](../../docs/customization.md). Structural elements are marked with `data-slot`. Slots are `bible-text`, `bible-heading`, `bible-paragraph`, `bible-poetry` and `bible-table`. Headings are also marked with `data-level`. Source markers are kept in `data-marker` on headings, paragraphs and poetry. Footnote triggers are marked with `data-footnote`. `dir` defaults to `passage.translation.direction`.

## DOM and offset contract

The React and [Svelte components share the DOM and offset rules](../ui-svelte/README.md#dom-and-offset-contract). Each segment is `span[data-verse][data-verses][data-offset]`. Only a starting segment has an ID and an `a[data-verse-number]`. `idPrefix="pv"` supports a parallel column whose verse links still point at `#vN`.

Offsets and highlight ranges are verse-relative, half-open UTF-16 offsets into Bible Core's `verseText(passage, verse)`. Bridge text uses the starting verse. Concatenate segment text nodes in document order, skipping descendants of `[data-verse-number]`, `[data-bible-note]` and `[data-bible-space]`, to recover that text exactly. Popover notes are portaled. Presentation spaces are displayed as one space but contribute no offset characters. Host notes and verse numbers are wrapped in excluded elements. Breaks add no text; separator spaces live outside verse spans. SSR comment nodes do not count as text. Custom renderers must preserve this invariant and avoid adding whitespace inside spans.

Highlights expose `data-hl-id`, `data-hl-ids` and optional `data-hl-color`. Hosts supply highlight colours and an element with the unique `hl-note-<id>` referenced by note-bearing highlights' `aria-details`. Highlight IDs must be unique on the page. Entity links use `data-entity-link`; disabling links preserves their text. Words of Jesus use `.wj`, coloured with `--bible-words-of-jesus` and a fallback. The registry installs zero-specificity `:where()` styles for `.wj`, `.verses-dimmed`, `.verse-target` and `.verse-target-single`, with the target opacity after dimming. App CSS can override them.

The [SSR contract tests](./src/registry/bible-text/bible-text.test.tsx) and [client tests](./src/registry/bible-text/bible-text.client.test.tsx) cover offsets, highlights, notes and hydration.

To inherit surrounding text color instead of the default red, set `--bible-words-of-jesus: currentColor` on a common ancestor. A host can conditionally color the existing `.wj` hook:

```css
.reader {
  --bible-words-of-jesus: currentColor;
}
.reader.red-letters .wj {
  color: #b91c1c;
}
```

Toggle `red-letters` on the reader to enable the host color. Nested variable overrides and normal CSS specificity still apply. See [Component customization](../../docs/customization.md#host-controlled-words-of-jesus-color).

## Install into an app

Start with a React 19 app configured for Tailwind 4 and shadcn (`components.json`, aliases and utils). The source uses style `radix-nova`, base colour `stone` and lucide icons, initialized with **shadcn 4.24.1**.

First install a built Bible Core Git release following [Bible Core installation](../bible-core/README.md#installation). Bible Core is not on npm; this monorepo's source branch is not an installable release. Replace `<version>` with a published Core version and use a registry ref containing these files:

```sh
pnpm add 'git+https://github.com/VictorUvarov/bible-core.git#bible-core-v<version>'
npx shadcn@4.24.1 add VictorUvarov/bible-core/bible-text#<tag-or-full-sha>
npx shadcn@4.24.1 add VictorUvarov/bible-core/bible-text-skeleton#<tag-or-full-sha>
```

The GitHub source syntax is `owner/repo/item#ref`. Pin a tag or full commit SHA; omitting the ref follows the moving default branch. The repository is public and needs no authentication, registry server or committed generated JSON. Verified local and GitHub-source trials are recorded below.

The text item declares `lucide-react` and upstream `popover`. The standalone skeleton item declares upstream `skeleton` and does not need Bible Core. Primitive and utility imports are rewritten to the consumer's configured aliases. Sibling imports remain relative. The registry copies `passage.tsx`, `inlines.tsx` and `types.ts` from `packages/bible-text/src`. Only the styled `bible-text.tsx` wrapper and Radix `bible-footnote.tsx` come from this app. The duplicate renderer is removed. No npm dependency on `@bible-atlas/bible-text` is needed. The workspace barrel is not installed.

With `components="@/components"`, use:

```tsx
import type { Passage } from "@bible-atlas/bible-core/passage";
import { BibleText } from "@/components/bible-text";
import { BibleTextSkeleton } from "@/components/bible-text-skeleton";

export function Chapter({ passage }: { passage: Passage }) {
  return <BibleText passage={passage} lang="en" dir="ltr" />;
}

export function Loading() {
  return <BibleTextSkeleton />;
}
```

Import `BibleInlines` from the installed `bible-text` wrapper to keep the registry's Popover defaults. Use it with a segment's `content` for a single-verse view; collect every segment when a verse spans blocks. See [the demo](./src/App.tsx) and its [invented passage](./src/demo/passage.ts).

## React Server Components

`BibleText`, `BibleInlines` and `BibleTextSkeleton` use no hooks or client-only APIs. An RSC host can import them directly from a server component and supply functions for labels, links and render props there. Only `bible-footnote.tsx` has `"use client"`; its boundary accepts a serialisable label and already-rendered children. Host functions never cross it. `decoratePassage` runs once per passage render; hosts can cache work above the component. The demo itself is a Vite SPA; automated boundary tests check the server-first contract without a Next.js demo.

## Build, demo and validation

From the workspace root:

```sh
pnpm --filter @bible-atlas/ui-react run dev
pnpm --filter @bible-atlas/ui-react run build
pnpm --filter @bible-atlas/ui-react run preview
pnpm --filter @bible-atlas/ui-react run typecheck
pnpm --filter @bible-atlas/ui-react run test
pnpm run registry:validate
```

The app is built into gitignored `packages/ui-react/dist`. The root [registry.json](../../registry.json) is the React registry source. The Svelte registry is kept separate. Both registry schemas and source paths are checked by `registry:validate` with the pinned CLI. For a temporary local trial build, use a gitignored scratch directory. From `packages/ui-react`:

```sh
pnpm exec shadcn build --cwd ../.. --output /absolute/path/to/bible-core/.dev/workflow/installable-bible-text/scratch/r
```

Create a fresh React TypeScript app in the adjacent `scratch/consumer` directory with its own `pnpm-workspace.yaml`. Initialize shadcn with `shadcn init --template vite --base radix --preset nova --yes --no-monorepo`. Install a locally packed Bible Core archive first. Keep `components="@/components"` in `components.json` to verify the existing import path. From `packages/ui-react`, install the built item directly from the local JSON file:

```sh
pnpm exec shadcn add --yes --cwd /absolute/path/to/bible-core/.dev/workflow/installable-bible-text/scratch/consumer /absolute/path/to/bible-core/.dev/workflow/installable-bible-text/scratch/r/bible-text.json
```

Use an absolute JSON path if running the CLI from another directory. A registry server is not needed for this local check. Import `BibleText` from `@/components/bible-text` in the consumer and run its TypeScript check. The installed sibling imports retain their explicit source extensions; enable `allowImportingTsExtensions` in the consumer's no-emit TypeScript config.

### Shared-source consumer verification

Verified on **2026-12-11** with **shadcn 4.24.1**, React 19.3.1 and TypeScript 6.0.3 in `.dev/workflow/installable-bible-text/scratch/consumer`. Initialization used the command above, with a locally packed Core 0.1.1 archive and the default components alias. `shadcn add` installed the built local JSON directly. No server was started.

Installed files were `src/components/{bible-text.tsx,passage.tsx,inlines.tsx,types.ts,bible-footnote.tsx}` and `src/components/ui/popover.tsx`. The consumer imported `BibleText` from `@/components/bible-text`. `pnpm exec tsc --noEmit -p tsconfig.json` passed with no edits to installed components. The wrapper's aliases and shared source's relative imports resolved. This check does not verify a pushed Git ref.

### Verified consumer installation

Verified on **2026-12-06** with **shadcn 4.24.1**, React 19.3.1, TypeScript 7.0.2 and Vite 8.4.1 in a fresh Vite React TypeScript app outside the workspace at `/private/tmp/claude-501/s/740487461704/scratchpad/react-registry/consumer`. Initialization used `shadcn init --template vite --base radix --preset nova --yes --no-monorepo`. Bible Core was preinstalled from a locally packed archive, with no workspace link; this did not test a hosted Git release.

Both items were built from the repository root into the adjacent scratch `build/` directory, served temporarily on localhost and installed with `shadcn add --yes <text-url> <skeleton-url>`. Custom aliases exercised rewriting: `components="@/reader/components"`, `ui="@/reader/ui"`, `utils="@/reader/lib/utils"`. Actual target files were:

- `src/reader/components/bible-text.tsx`
- `src/reader/components/bible-inlines.tsx`
- `src/reader/components/bible-footnote.tsx`
- `src/reader/components/types.ts`
- `src/reader/components/bible-text-skeleton.tsx`
- Upstream primitives at `src/reader/ui/popover.tsx` and `src/reader/ui/skeleton.tsx`; initialization utility at `src/reader/lib/utils.ts`.

Primitive and utility imports use the custom aliases; `./bible-inlines`, `./bible-footnote` and `./types` resolve unchanged. `src/index.css` contains all four `:where()` rules in order. `tsc --noEmit -p tsconfig.app.json`, `tsc --noEmit -p tsconfig.node.json` and the production build passed without editing installed components. No explicit file targets or CSS fallback was needed. The temporary localhost server was stopped after verification.

### Verified GitHub-source install

Verified on **2026-12-06** with **shadcn 4.24.1**, installing both items from `VictorUvarov/bible-core` at **`d3bae24fb82294d956c77d3474e8be456a77ab13`** into a fresh Vite React TypeScript app at `/private/tmp/claude-501/s/740487461704/scratchpad/react-registry-gh/`. Setup used Tailwind 4, base colour stone, the same custom aliases and a locally packed Bible Core archive.

Targets matched the local trial: `src/reader/components/{bible-text.tsx,bible-inlines.tsx,bible-footnote.tsx,types.ts,bible-text-skeleton.tsx}`, upstream primitives at `src/reader/ui/{popover.tsx,skeleton.tsx}` and the initialization utility at `src/reader/lib/utils.ts`. Primitive/utility alias rewriting, relative sibling imports and the four ordered `:where()` rules in `src/index.css` matched the local trial. Both consumer `tsc --noEmit` checks, the production build and `shadcn registry validate VictorUvarov/bible-core#d3bae24fb82294d956c77d3474e8be456a77ab13` passed. No fallback or installed component edits were needed.
