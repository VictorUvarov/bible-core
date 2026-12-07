# Component customization

The React and Svelte components render a `Passage` with the same DOM in both frameworks. They provide structure, semantics and accessibility. Visual design is left to the application.

The components are distributed as copy-in source through shadcn registries. Your application owns the installed files. Installation is covered in the [React README](../packages/ui-react/README.md#install-into-an-app) and the [Svelte README](../packages/ui-svelte/README.md#install-into-an-app).

## Ways to customize

Use the lightest option that does the job.

1. **CSS on styling hooks.** Target the data attributes below. No component changes are needed.
2. **Props.** Pass `className`/`class`, labels, link handling and verse anchors.
3. **Render props or snippets.** Replace how headings, highlights, notes or links render.
4. **Edit the copied source.** The files are yours. Do this for structural changes, such as removing the default Tailwind classes.

## Styling hooks

Every structural element has a stable attribute. Both frameworks emit the same hooks.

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

The components ship with a few Tailwind utility classes, so they look reasonable after installation. These are the only visual defaults:

- The article sets spacing, font size and line height.
- Headings, verse numbers, links and the footnote icon use the shadcn theme tokens `--primary`, `--secondary` and `--muted-foreground`.
- Poetry indent is set inline as `{indent}em`.
- `.wj` falls back to a red when `--bible-words-of-jesus` is not set.

Override them with CSS on the hooks above, or delete them from the copied source. The components do not depend on any Bible Atlas design decision.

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

All English text has a prop. Pass translated strings for `verseAriaLabel`, `highlightLabel` and `footnoteLabel`.

## DOM and offset contract

Custom renderers must keep these rules, or highlights and selections will be misplaced:

- Do not add text or whitespace inside a verse span. Separator spaces are placed between spans.
- Keep verse numbers inside `a[data-verse-number]`, so selection code can skip them.
- Keep notes zero-width. The default footnote content is portaled out of the text.

The full contract, with the offset rules, is in the [Svelte README](../packages/ui-svelte/README.md#dom-and-offset-contract). The React components follow the same contract.

## Accessibility

- Verse numbers are links with an accessible label such as "Verse 16" or "Verses 11-12".
- Footnotes use a button with an accessible label and a keyboard-operable popover.
- Highlights that have notes are focusable and reference the note with `aria-details`. The host must render the element with ID `hl-note-{id}`.
- Headings are real heading elements. Set the starting level to fit your page with `renderHeading`.
- `lang` and `dir` are set on the article, headings and paragraphs.
