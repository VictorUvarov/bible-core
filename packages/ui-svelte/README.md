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
- Walk segment text nodes in document order, skipping number links and footnote markers: their concatenation equals `verseText`. Notes are portaled and breaks add no text. One separator space is emitted before each segment after the first in a paragraph, poetry block or table cell. It is outside the spans. No separator is emitted after the final segment. Do not insert whitespace inside spans or inline wrappers: it shifts stored offsets.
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

The registry source uses `$lib`. For apps that import through `#lib`, configure these `components.json` aliases:

```json
{
  "aliases": {
    "lib": "#lib",
    "components": "#lib/components",
    "ui": "#lib/ui",
    "utils": "#lib/utils",
    "hooks": "#lib/hooks"
  }
}
```

Add a subpath imports map to the host's `package.json`:

```json
{
  "imports": {
    "#lib/*": "./src/lib/*"
  }
}
```

Declare both aliases in `tsconfig.json`. The pinned CLI validates `$lib` even when the configured aliases use `#lib`:

```json
{
  "compilerOptions": {
    "paths": {
      "$lib": ["./src/lib"],
      "$lib/*": ["./src/lib/*"],
      "#lib": ["./src/lib"],
      "#lib/*": ["./src/lib/*"]
    }
  }
}
```

Merge these entries into the host configuration. Keep any framework-required compiler options and paths. Ensure the host bundler resolves the same imports. The [consumer fixture](./fixtures/existing-app/) supplies a complete Svelte + TypeScript + Vite example.

The module at the `utils` alias must export `cn`. Direct `import { cn } from "cn"` statements elsewhere in the app do not provide this export. Install the version pinned by this workspace:

```sh
pnpm add cn@0.3.3
```

For `utils="#lib/utils"`, create or update `src/lib/utils.ts`:

```ts
export { cn } from "cn";
```

Keep any other utility exports required by your primitives. Installed `BibleText` imports `cn` from `#lib/utils.js`; customized primitives may continue importing directly from `cn`.

The registry build emits `$UI$` and `$UTILS$` placeholders. These are rewritten by the installer. Relative imports between item files are preserved. If Popover or Skeleton has been customized, decline the global overwrite prompt, then decline each primitive's overwrite prompt. In CLI 1.8.2, `--yes` skips the initial install confirmation but still asks about overwrites. The individual overwrite prompts default to Yes; explicitly answer No. The existing primitives must support the props and exports used by the installed components.

### Verified consumer installation

Run `pnpm run test:registry-install` from the workspace root. The [script](./scripts/test-registry-install.mjs) builds both registry items, packs the current Bible Core checkout and copies the committed consumer fixture to a temporary directory outside the workspace. This follows the [React custom-alias trial](../ui-react/README.md#verified-consumer-installation), with automated preservation checks.

The workspace's pinned `shadcn-svelte@1.8.2` installs both items from a temporary local registry transport. Every overwrite prompt is answered No. SHA-256 checksums are compared for every customized Popover and Skeleton file, including their exports. The script fails if the expected prompts are absent or cannot be answered. No installed component or primitive edits are made.

Installed files are `src/lib/components/{bible-text.svelte,bible-inlines.svelte,bible-footnote.svelte,types.ts,bible-text-skeleton.svelte}`. Primitive imports must resolve through `#lib/ui/.../index.js` and the utility import through `#lib/utils.js`. The fixture imports all four components and uses direct `cn` imports. `svelte-check --tsconfig ./tsconfig.json --fail-on-warnings` checks the complete consumer. The temporary transport and consumer directory are removed when the script exits.

This verifies local built items and a packed Core archive. Hosted registry URLs and Git release installation are separate checks. See [Development](../../docs/development.md#commands-from-the-root) for network requirements.

## Migration boundaries

Hash highlight effects and selection-to-offset controllers are owned by the host. The registry provides verse links and CSS hooks; it does not listen for hash changes, manage target classes or map browser selections into annotations. Keep that application logic in the host when replacing a renderer.

A separator is emitted only between adjacent segments in a paragraph, poetry block or table cell. There is no separator after its final segment. A renderer that appended a space after every segment will therefore produce different HTML snapshots: the trailing separator text node disappears. Update snapshots to match the registry markup. Preserve spaces that belong to the segment content itself; they contribute to verse offsets.

For continuation segments, collect every `span[data-verse]` for the verse in document order, including spans without an ID or verse-number link. Read each span's `data-offset`; it is the segment's start in the complete verse text. Use `data-verses` to find bridge coverage, then address the bridge text by its starting `data-verse` value. Do not select only `#vN`, which identifies the starting segment alone.

When measuring a segment's text, walk its text nodes and skip descendants of `[data-verse-number]` and `[data-footnote]`. The default note trigger carries `data-footnote`; custom note snippets must provide an equivalent exclusion hook. Ignore comment nodes, breaks and separator spaces outside the verse spans. Add the segment's `data-offset` to the local UTF-16 text position to obtain a verse-relative offset. See the [DOM and offset contract](#dom-and-offset-contract).
