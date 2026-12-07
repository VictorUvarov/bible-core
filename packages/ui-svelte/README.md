# @bible-atlas/ui-svelte

Copy-in Svelte 5 components for rendering Bible Core passages, distributed through a shadcn-svelte registry. Registry source and an invented-text demo are provided by this private SvelteKit app. Installed source is owned by the application. Bible Core's Git release and pack tooling is kept separate.

## Components and props

| Component           | Props and defaults                                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BibleText`         | Required `passage`; optional `highlights: ReadonlyMap<number, readonly T[]>`, `idPrefix="v"`, `verseHref` (defaults to `#vN`), `verseLabel` (number or bridge range), `verseAriaLabel` (English verse label), `heading` snippet, and article HTML attributes including `lang`, `dir` and `class` |
| `BibleInlines`      | Required `content` of plain or decorated inlines; `red=false` carries words-of-Jesus state into a standalone tree                                                                                                                                                                                |
| `BibleFootnote`     | Required `note`; `label="Footnote"`; optional `options` (`links`, `linkHref`, `link`, `footnoteLabel`); icon-only trigger and portaled popover                                                                                                                                                   |
| `BibleTextSkeleton` | `label="Loading chapter"`; optional `srLabel` adds screen-reader text; deterministic layout with busy/polite semantics                                                                                                                                                                           |

`BibleText` and `BibleInlines` share `links=true`, `linkHref` (identity by default), `highlightLabel` (English default), `footnoteLabel="Footnote"`, and the `mark`, `note` and `link` snippet overrides. `mark` receives the covering annotations and a children snippet; `note` receives the note; `link` receives the transformed href and a children snippet. `heading` receives the heading block. Custom snippets must preserve the text and DOM contract needed by the host.

Default footnotes inherit `links`, `linkHref`, `link` and `footnoteLabel` from the host inline renderer. Standalone `BibleFootnote` accepts these through `options`. Notes keep the same link policy and URL transform as the verse, including custom link snippets. `mark` and `highlightLabel` are omitted because Bible Core note content is unannotated; `note` is omitted so a host note override is not recursively applied inside default footnotes.

`BibleHighlight` has `id`, `start`, `end`, optional `color` and `hasNote`. Generic annotations retain host fields for snippets and labels. Shared types are in [types.ts](./src/lib/registry/bible-text/types.ts). The workspace [barrel](./src/lib/registry/bible-text/index.ts) exports all four components and types; registry installs use the individual files below.

Styling hooks, shared props and accessibility notes for both frameworks are in [Component customization](../../docs/customization.md). Structural elements are marked with `data-slot`. Slots are `bible-text`, `bible-heading`, `bible-paragraph`, `bible-poetry` and `bible-table`. Headings are also marked with `data-level`. Source markers are kept in `data-marker` on headings, paragraphs and poetry. Footnote triggers are marked with `data-footnote`. `dir` defaults to `passage.translation.direction`.

## DOM and offset contract

- A passage renders one `article` with ordered headings, paragraphs, poetry, tables and line breaks. Poetry uses logical indentation. Pass `lang` and `dir` on the article; headings and paragraphs inherit the configured values explicitly.
- Each segment is `span[data-verse][data-verses][data-offset]`. `data-verses` lists bridge numbers with spaces. Only a verse's starting segment has an ID (`vN` by default) and an `a[data-verse-number]`. A parallel column can use `idPrefix="pv"` while its number links still target `#vN`.
- `data-offset` and highlight ranges use verse-relative UTF-16 code units against Bible Core's `verseText(passage, verse)`. Ranges are half-open `[start, end)`; choose boundaries that preserve surrogate pairs and grapheme clusters. Bridge text is addressed by its starting verse.
- Walk segment text nodes in document order, skipping number links and footnote markers: their concatenation equals `verseText`. Notes are portaled, breaks add no text, and one space separates consecutive spans outside the spans. Do not insert whitespace inside spans or inline wrappers: it shifts stored offsets.
- Default highlights use `mark[data-hl-id][data-hl-ids]`, optional `data-hl-color`, accessible labels, and, for annotations with notes, `tabindex="0"` and `aria-details="hl-note-ID"`. Note-bearing highlights emit `aria-details="hl-note-<id>"`; the host must render an element with that id, and the id must be unique on the page, so highlight ids must be unique. The host also supplies highlight colours.
- Entity links use `a[data-entity-link]`; `links={false}` preserves their text in spans. Words of Jesus use `.wj` and `--bible-words-of-jesus`. Zero-specificity global styles support `.verses-dimmed`, `.verse-target` and `.verse-target-single`, allowing app styles to override them.

The [SSR tests](./src/lib/registry/bible-text/bible-text.test.ts) check selection text and offsets across poetry, bridges, tables, paragraph continuations, overlaps and notes.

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

## Build and demo

From the workspace root:

```sh
pnpm --filter @bible-atlas/ui-svelte run build
pnpm --filter @bible-atlas/ui-svelte run dev
pnpm --filter @bible-atlas/ui-svelte run registry:build
pnpm --filter @bible-atlas/ui-svelte run typecheck
pnpm --filter @bible-atlas/ui-svelte run test
```

Registry JSON is written to `static/r/index.json`, `static/r/bible-text.json` and `static/r/bible-text-skeleton.json`. `static/r/` is gitignored; run `registry:build` before serving or deploying the registry. The app build and registry build are separate commands. Hosting is left to the maintainer.

## Install into an app

Start with a Svelte 5 app configured for Tailwind 4 and shadcn-svelte (`components.json`, aliases and utils). First install a built Bible Core Git release pinned to an immutable tag or SHA, following [Bible Core installation](../bible-core/README.md#installation):

```sh
pnpm add 'git+https://github.com/VictorUvarov/bible-core.git#bible-core-v<version>'
pnpm dlx shadcn-svelte@1.8.2 add https://YOUR-REGISTRY/r/bible-text.json
pnpm dlx shadcn-svelte@1.8.2 add https://YOUR-REGISTRY/r/bible-text-skeleton.json
```

Replace `<version>` with a published Core version and use your registry URL. Bible Core is not on npm; the monorepo source branch is not an installable release. The text item declares `@lucide/svelte` and upstream `popover`; the standalone skeleton item declares upstream `skeleton` and needs no Bible Core. Pin dependencies in the consuming app according to its dependency policy.

With `components="$lib/components"`, imports look like:

```svelte
<script lang="ts">
  import BibleText from "$lib/components/bible-text.svelte";
  import BibleInlines from "$lib/components/bible-inlines.svelte";
  import BibleTextSkeleton from "$lib/components/bible-text-skeleton.svelte";
  import type { Passage } from "@bible-atlas/bible-core/passage";

  let { passage }: { passage: Passage } = $props();
</script>

<BibleText {passage} lang="en" dir="ltr" />
<BibleTextSkeleton />
```

Use `BibleInlines` with a segment's `content` for a single-verse view; collect all segments when that verse spans blocks. The demo shows both forms in [the page](./src/routes/+page.svelte) using [invented passage data](./src/lib/demo/passage.ts).

### Alias configuration for `#lib` projects

The registry source uses `$lib`. A `#lib` imports map is not provided. For apps that import through `#lib`, set the `components.json` aliases (`lib`, `components`, `ui`, `utils`, `hooks`) to the corresponding `#lib` paths. The pinned CLI also validates `$lib` against tsconfig. Declare `$lib` and `$lib/*` paths, or use `$lib` throughout. Ensure SvelteKit and TypeScript resolve the chosen aliases.

The registry build emits `$UI$` and `$UTILS$` placeholders. These are rewritten by the installer. Relative imports between item files are preserved. Review the CLI overwrite prompt before replacing existing primitives.

### Verified consumer installation

Verified on 2026-12-06 with `shadcn-svelte@1.8.2`, Svelte 5.60.2 and SvelteKit 3.5.0 in a fresh app outside the workspace at `/Users/victor/.cache/bible-text-registry-check/consumer-app`. Both items were installed from a temporary localhost server with `shadcn-svelte add --yes <text-url> <skeleton-url>`. Bible Core was preinstalled from a locally packed archive of this checkout to check the current API without a workspace link; this trial did not test a hosted Git release.

With the app's components and ui aliases, the actual files were:

- `src/lib/components/bible-text.svelte`
- `src/lib/components/bible-inlines.svelte`
- `src/lib/components/bible-footnote.svelte`
- `src/lib/components/types.ts`
- `src/lib/components/bible-text-skeleton.svelte`
- Upstream primitives under `src/lib/components/ui/popover/` and `src/lib/components/ui/skeleton/`; utilities at `src/lib/utils.ts` from shadcn initialization.

Item directories are named in CLI progress labels. Component files are installed directly under the components alias. Primitive imports became `$lib/components/ui/.../index.js`, utilities became `$lib/utils.js`, and sibling `.svelte`/`./types.js` imports survived. `svelte-check --tsconfig ./tsconfig.json --fail-on-warnings` passed with **0 errors and 0 warnings**. No installed component edits were needed. The localhost server was stopped in the installation shell call. SvelteKit printed its existing `$lib` alias deprecation notice separately from check diagnostics.
