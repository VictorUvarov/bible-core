# Bible Text

`@bible-atlas/bible-text` renders Bible Core passages in React or Preact through
`preact/compat`. Built ESM, declarations and an optional stylesheet are provided.
No styling framework is required. React and Bible Core are peers.

## Install for a trial

Run these commands from the Bible Core checkout:

```sh
pnpm run pack:trial
```

Two archives are written to the gitignored `.trial/` directory:
`bible-atlas-bible-core-0.1.1.tgz` and `bible-atlas-bible-text-0.1.0.tgz`.
Copy both into your app's `vendor/` directory. In pnpm 11, add the Core override
in the app's `pnpm-workspace.yaml` before installing:

```yaml
overrides:
  "@bible-atlas/bible-core": "file:./vendor/bible-atlas-bible-core-0.1.1.tgz"
```

```sh
pnpm add -E ./vendor/bible-atlas-bible-core-0.1.1.tgz ./vendor/bible-atlas-bible-text-0.1.0.tgz
```

Keep the generated `file:` dependencies and lockfile. Use the app's existing
React 18+ installation. For Preact, alias `react`, `react-dom` and
`react/jsx-runtime` to `preact/compat`, `preact/compat` and `preact/jsx-runtime`.
`@preact/preset-vite` supplies these aliases. Map React types to `preact/compat`
as shown in [the checked Preact example](./examples/tsconfig.json).
The archives are trial artifacts. No npm release is required.

## Render a chapter

```tsx
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { BibleText } from "@bible-atlas/bible-text";
import "@bible-atlas/bible-text/styles.css";

export function Chapter({ chapter }: { chapter: unknown }) {
  const passage = fromFreeUseBible(chapter, undefined, { noteSpacing: "presentation" });
  return <BibleText passage={passage} lang="en" />;
}
```

No CSS import is required for text, headings, numbers or native footnotes.
Import the optional stylesheet for poetry indentation, verse-number appearance,
red lettering and spacing. Supply equivalent host rules if you omit it.
Native footnotes use the browser Popover API. Use `renderNote` for host behavior
or browsers without popover support.

The defaults use `:where()`, so a host class overrides them. Custom properties
include `--bible-line-height`, `--bible-words-of-jesus`,
`--bible-verse-number-color`, `--bible-verse-number-size`,
`--bible-verse-number-gap` and `--bible-poetry-indent`. Poetry indentation uses
`padding-inline-start`. Direction defaults to the passage translation's direction.

## Props

`BibleText` accepts ordinary article attributes and these props. Only `passage`
is required. Public types are exported from the package root.

| Prop                                                    | Behavior                                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `passage`                                               | Core `Passage`; fetching and state are owned by the host.                                                          |
| `highlights`                                            | Map from verse number to `BibleHighlight[]`; ranges are half-open UTF-16 offsets.                                  |
| `segmentProps(segment)`                                 | Extra span attributes. Classes and style objects merge. Contract attributes stay protected.                        |
| `renderVerseNumber(segment, label)`                     | Host verse number, inside an excluded wrapper. Return `null` to hide it.                                           |
| `onVerseClick(target, event)`                           | Delegated article click; target has `verse`, `verses` and `segment`. Notes, anchors and verse numbers are skipped. |
| `renderNote(note)`                                      | Host note content, inside an excluded wrapper. Return `null` to hide it.                                           |
| `renderMark(annotations, children)`                     | Host highlight markup. Preserve the supplied children.                                                             |
| `renderLink(href, children)`                            | Host link markup. Preserve the supplied children.                                                                  |
| `renderHeading(block)`                                  | Host heading markup. Return `null` to hide headings.                                                               |
| `links`, `linkHref(href)`                               | Enable links (default `true`) and transform destinations.                                                          |
| `wordsOfJesusClassName`                                 | Replace the default `bible-wj wj` classes. The copy-in registry uses `wj`.                                         |
| `highlightLabel(highlight)`, `footnoteLabel`            | Accessible labels for default highlights and note triggers.                                                        |
| `idPrefix`                                              | Verse/note ID prefix, default `v`. Use a distinct prefix for each passage on a page.                               |
| `verseHref(verse)`                                      | Number destination, default `#v${verse}`. Adjust it when changing the prefix.                                      |
| `verseLabel(segment)`, `verseAriaLabel(label, segment)` | Visible and accessible verse labels; bridges default to ranges.                                                    |

`BibleInlines` accepts `content`, the inline options above (`links`, `linkHref`,
labels, `wordsOfJesusClassName` and note/mark/link renderers), `red` and `noteId(index)`. Standalone note
IDs default to `v0-nN`; provide `noteId` for multiple standalone trees.
The [Preact chapter example](./examples/preact-chapter.tsx) shows a highlight,
a host note and a verse click callback.

## DOM and offset contract

Blocks are kept in document order inside `article[data-slot="bible-text"]`.
Paragraphs, poetry and tables expose `data-slot` hooks. Each verse segment has:

- `data-verse`: its start verse number.
- `data-verses`: covered verse numbers separated by spaces, including bridges.
- `data-offset`: its UTF-16 offset in Core's `verseText`.
- `id`: prefix plus verse number, only on the start segment.

Only the start segment has a verse number. A verse can span several segments.
One space is placed between adjacent segments outside their spans.
`segmentProps` cannot override `id`, `data-verse`, `data-verses` or `data-offset`.
Bridge anchors exist only for the start verse; use Core's `resolveVerse` for a
verse inside a bridge.

Collect segment text while excluding descendants of `[data-verse-number]`,
`[data-bible-note]` and `[data-bible-space]`. The result equals Core's segment
text. Concatenate segments in document order to obtain `verseText`.
Host notes and numbers are always wrapped in excluded elements. Presentation
spaces contain one displayed U+0020 but contribute no offset characters.
Host mark/link renderers must preserve their text children to keep this contract.

For a miniature verse containing `only`, a note, a presentation space and `Son`,
offset text is `onlySon`. A DOM point at index 1 in the `Son` text node maps to
verse offset 5: segment offset 0 + four counted characters before that node + 1.
A highlight `[4, 7)` marks `Son`. In a continuation segment with `data-offset="20"`,
a text position after three counted characters maps to 23. DOM `Range.toString()`
alone includes excluded content and cannot supply these offsets.

This helper maps a text-node position using the exclusions above. Positions on
element boundaries need normalization to a text node by the host.

```ts
export function verseOffset(node: Text, localOffset: number): number | null {
  const excluded = "[data-verse-number], [data-bible-note], [data-bible-space]";
  const parent = node.parentElement;
  const segment = parent?.closest<HTMLElement>("[data-verse]");
  if (!segment || parent?.closest(excluded)) return null;
  if (localOffset < 0 || localOffset > node.length) return null;
  const walker = node.ownerDocument.createTreeWalker(segment, 4); // SHOW_TEXT
  let offset = Number(segment.dataset.offset);
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    if (current.parentElement?.closest(excluded)) continue;
    if (current === node) return offset + localOffset;
    offset += current.textContent?.length ?? 0;
  }
  return null;
}
```

Under Free Use Bible presentation spacing, offsets match raw source text parts,
including `onlySon`. See the [adapter policy](../../docs/passage-model.md) for
spacing and subtitle behavior. Exhaustive Core inline switches must handle
`kind: "space"`. The [Seed trial](../../docs/integrations/seed-bible.md#trying-one-chapter)
lists remaining integration work and visible differences.
