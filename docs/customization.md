# Component customization

A `Passage` is rendered with the same DOM in React and Svelte. Structure, semantics and accessibility are provided. Visual design is left to the application.

The components are distributed as copy-in source through shadcn registries. The installed files are owned by your application. Installation is covered in the [React README](../packages/ui-react/README.md#install-into-an-app) and the [Svelte README](../packages/ui-svelte/README.md#install-into-an-app).

## Ways to customize

Use the lightest option that does the job.

1. **CSS on styling hooks.** Target the data attributes below. No component changes are needed.
2. **Props.** Pass `className`/`class`, labels, link handling and verse anchors.
3. **Render props or snippets.** Replace how headings, highlights, notes or links render.
4. **Edit the copied source.** The files are yours. Do this for structural changes, such as removing the default Tailwind classes.

## Styling hooks

Every structural element is marked with a stable attribute. The same hooks are emitted by both frameworks.

| Element                | Hook                                                       | Notes                                                      |
| ---------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| Passage `article`      | `[data-slot="bible-text"]`                                 | Carries `lang` and `dir`.                                  |
| Heading `h2` or `h3`   | `[data-slot="bible-heading"]`, `data-level`, `data-marker` | Level 0 or 1 renders `h2`; deeper levels render `h3`.      |
| Paragraph `p`          | `[data-slot="bible-paragraph"]`, `data-marker`             | `data-marker` is the source marker, such as `p` or `m`.    |
| Poetry line `p`        | `[data-slot="bible-poetry"]`, `data-indent`, `data-marker` | Indent is also set as inline `padding-inline-start`.       |
| Table                  | `[data-slot="bible-table"]`                                |                                                            |
| Verse segment `span`   | `[data-verse]`, `data-verses`, `data-offset`               | The first segment of a verse has `id="v{n}"`.              |
| Verse number `a`       | `[data-verse-number]`                                      | Links to `#v{n}` by default.                               |
| Character style `span` | `[data-char="{marker}"]`                                   | For example `nd` (divine name) or `d` (descriptive title). |
| Words of Jesus         | `.wj`                                                      | Colored with `--bible-words-of-jesus`.                     |
| Highlight `mark`       | `[data-hl-id]`, `data-hl-ids`, `data-hl-color`             | Only rendered for highlights you pass in.                  |
| Entity link `a`        | `[data-entity-link]`                                       | Rendered as a `span` when `links` is false.                |
| Footnote trigger       | `[data-footnote]`                                          | A button with an accessible label.                         |

State classes are applied by the host and styled with zero-specificity rules:

| Class                  | Effect                                     |
| ---------------------- | ------------------------------------------ |
| `.verses-dimmed`       | On a container, dims every verse.          |
| `.verse-target`        | On a verse span, keeps it at full opacity. |
| `.verse-target-single` | On a verse span, underlines it.            |

### Example

```css
[data-slot="bible-text"] {
  font-family: "Literata", serif;
  --bible-words-of-jesus: #b91c1c;
}

[data-slot="bible-paragraph"][data-marker="p"] {
  text-indent: 1.5em;
}

[data-slot="bible-heading"][data-level="0"],
[data-char="d"] {
  font-style: italic;
}

[data-verse-number] {
  font-size: 0.65em;
  color: gray;
}

mark[data-hl-color="yellow"] {
  background: #fef08a;
}
```

## Default styles

A few Tailwind utility classes are shipped as visual defaults. These are the only visual defaults:

- Spacing, font size and line height are set on the article.
- Headings, verse numbers, links and the footnote icon are styled with shadcn theme tokens. These are `--primary`, `--secondary` and `--muted-foreground`.
- Poetry indent is set inline as `{indent}em`.
- `.wj` falls back to a red when `--bible-words-of-jesus` is not set.

Override them with CSS on the hooks above, or delete them from the copied source.

### Host-controlled words-of-Jesus color

Set the variable on a common ancestor to inherit the surrounding text color instead of the
default red. The host can then enable its own color conditionally:

```css
.reader {
  --bible-words-of-jesus: currentColor;
}

.reader.red-letters .wj {
  color: #b91c1c;
}
```

Apply `red-letters` to the reader when desired. With the class absent, `.wj` inherits its
surrounding color. Set the variable close enough to the passage that no nested override replaces
it; normal CSS cascade and specificity still apply. This changes only presentation, not markup,
verse text or UTF-16 offsets.

## Props, render props and snippets

| Purpose                     | React                               | Svelte                            |
| --------------------------- | ----------------------------------- | --------------------------------- |
| Container class             | `className`                         | `class`                           |
| Text language and direction | `lang`, `dir`                       | `lang`, `dir`                     |
| Anchor ID prefix            | `idPrefix` (default `v`)            | `idPrefix`                        |
| Verse number link           | `verseHref(verse)`                  | `verseHref`                       |
| Verse number text and label | `verseLabel`, `verseAriaLabel`      | `verseLabel`, `verseAriaLabel`    |
| Highlights                  | `highlights` map by verse           | `highlights`                      |
| Links on or off, rewriting  | `links`, `linkHref`                 | `links`, `linkHref`               |
| Accessible labels           | `highlightLabel`, `footnoteLabel`   | `highlightLabel`, `footnoteLabel` |
| Custom heading              | `renderHeading(block)`              | `heading` snippet                 |
| Custom highlight            | `renderMark(annotations, children)` | `mark` snippet                    |
| Custom footnote             | `renderNote(note)`                  | `note` snippet                    |
| Custom link                 | `renderLink(href, children)`        | `link` snippet                    |

`dir` defaults to `passage.translation.direction`. Pass `dir` to override it. `lang` is not set by default, because sources use different language code systems. Pass a BCP 47 tag, such as `ar`, for correct screen reader pronunciation.

All English text can be replaced through props. Pass translated strings for `verseAriaLabel`, `highlightLabel` and `footnoteLabel`.

## DOM and offset contract

Custom renderers must keep these rules, or highlights and selections will be misplaced:

- Do not add text or whitespace inside a verse span. Separator spaces are placed between spans.
- Keep verse numbers inside `[data-verse-number]`, so selection code can skip them.
- Render a presentation space as `span[data-bible-space]` containing one space. It is excluded from offset text.
- Keep notes zero-width. The default footnote content is portaled out of the text.

The authoritative contract is in the [Bible Text README](../packages/bible-text/README.md#dom-and-offset-contract). Svelte follows its offset rules with `a[data-verse-number]` and `[data-footnote]` markers. See the [Svelte details](../packages/ui-svelte/README.md#dom-and-offset-contract) for custom note snippets.

## Accessibility

- Verse numbers are links with an accessible label such as "Verse 16" or "Verses 11-12".
- Footnotes are rendered with an accessible button and a keyboard-operable popover.
- Highlights with notes are focusable. Each note is referenced with `aria-details`. Render the note element with ID `hl-note-{id}` in the host.
- Headings are real heading elements. Set the heading level with React's `renderHeading` or Svelte's `heading` snippet.
- `lang` and `dir` are set on the article, headings and paragraphs.
