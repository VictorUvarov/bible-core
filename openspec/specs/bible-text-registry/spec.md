# bible-text-registry Specification

## Purpose

Provide copy-in Svelte components, distributed as a shadcn-svelte registry, that render Bible Core passages so applications such as bible-atlas can replace their own scripture text rendering.

## Requirements

### Requirement: Render a passage

The registry SHALL provide a passage component that renders every block kind in a Bible Core `Passage`: headings, paragraphs, poetry lines with their indent level, tables, and line breaks. Blocks SHALL appear in passage order inside a single `article` element. Poetry indentation SHALL use logical (inline-start) properties only.

#### Scenario: Mixed blocks

- **WHEN** a passage containing a heading, a paragraph, poetry lines at indents 1 and 2, a table and a line break is rendered
- **THEN** each block appears once, in passage order, with the heading text, verse content and table cells visible

#### Scenario: Right-to-left layout

- **WHEN** a passage is rendered with `dir="rtl"`
- **THEN** headings and paragraphs carry that direction, and no rendered class or style uses physical left or right positioning

### Requirement: Verse markup contract

Each verse segment SHALL render as a `span` with `data-verse` set to its start verse, `data-verses` listing every verse number it covers separated by spaces, and `data-offset` set to the segment's offset within the verse text. Only the segment that starts a verse SHALL carry an `id` (the configured prefix followed by the verse number, default prefix `v`) and a leading verse-number link marked `data-verse-number`. Within a block, exactly one space text node SHALL separate consecutive verse spans, placed outside the spans.

#### Scenario: Verse split across poetry lines

- **WHEN** a verse spans three poetry lines
- **THEN** three spans have the same `data-verse`, only the first has an `id` and a verse-number link, and their `data-offset` values match the segment offsets

#### Scenario: Verse bridge

- **WHEN** a segment covers verses 11 to 12
- **THEN** its span has `data-verse="11"` and `data-verses="11 12"`, the number link reads `11-12` by default, and the link has an accessible label

#### Scenario: Parallel column

- **WHEN** a passage is rendered with ID prefix `pv`
- **THEN** verse IDs are `pvN`, IDs remain unique, and verse-number links still point to `#vN` by default

### Requirement: Text offset invariant

For every verse span, the non-empty text nodes inside it, excluding the verse-number link, footnote markers and presentation spaces (`[data-bible-space]`), SHALL concatenate to exactly the visible text of that segment. Concatenating every span of a verse in document order SHALL equal Bible Core's `verseText` for that verse. Highlights, links, words of Jesus, footnotes and presentation spaces SHALL NOT add or remove characters.

#### Scenario: Decorated verse

- **WHEN** a verse with a link, a footnote, words of Jesus and two overlapping highlights is rendered
- **THEN** the text collected from its spans equals `verseText(passage, verse)`

#### Scenario: Presentation space

- **WHEN** a verse containing a `space` inline is rendered
- **THEN** a `[data-bible-space]` element containing one space is present, and the collected text still equals `verseText(passage, verse)`

### Requirement: Highlights

The passage component SHALL accept highlights keyed by verse number, with verse-relative offsets as defined by Bible Core. Each highlighted text run SHALL render as a `mark` with `data-hl-id` (first highlight), `data-hl-ids` (all covering highlight IDs), and `data-hl-color` when a colour is set. A highlight with a note SHALL make its mark keyboard-focusable and reference `hl-note-<id>` through `aria-details`. The component SHALL NOT style highlight colours.

#### Scenario: Highlight across a line break

- **WHEN** a highlight covers the end of one poetry line and the start of the next for the same verse
- **THEN** both spans contain a mark with that highlight's ID

#### Scenario: Overlapping highlights

- **WHEN** two highlights overlap in one verse
- **THEN** the overlapping run's mark lists both IDs in `data-hl-ids`

### Requirement: Inline content

The components SHALL render emphasis as `em`, line breaks as `br`, character spans with their marker, words of Jesus with the `wj` class, and footnotes as an icon-only trigger that opens the note in a popover rendered outside the verse span. Entity links SHALL render as `a[data-entity-link]` with a host-transformed `href`; when links are disabled they SHALL render as plain text containers with the same text. A standalone inline component SHALL render the content of a single verse with the same rules.

#### Scenario: Links disabled

- **WHEN** a passage with entity links is rendered with links disabled
- **THEN** no `a[data-entity-link]` is present and the verse text is unchanged

#### Scenario: Localised link

- **WHEN** the host passes a link transform that prefixes `/es`
- **THEN** every entity link `href` carries the prefix

#### Scenario: Footnote

- **WHEN** a verse contains a note
- **THEN** an icon trigger with the configured accessible label appears in place, and activating it shows the note text

### Requirement: Host injection

All user-visible strings (verse-range labels, highlight labels, footnote label, loading labels), link URLs, verse-number hrefs, scripture language and direction SHALL be configurable by the host. The components SHALL provide English defaults and SHALL NOT import application modules. Hosts SHALL be able to override heading, mark, footnote and link rendering.

#### Scenario: Custom labels

- **WHEN** the host supplies a footnote label and a verse-range label function
- **THEN** the rendered accessible labels use the supplied text

### Requirement: Loading placeholder

The registry SHALL provide a loading placeholder that announces itself as busy to assistive technology, includes a configurable screen-reader label, and renders the same fixed layout on every render.

#### Scenario: Server and client render

- **WHEN** the placeholder is rendered on the server and then hydrated
- **THEN** the markup matches and the region is marked `aria-busy="true"` with a polite live region

### Requirement: Registry distribution

The package SHALL build a shadcn-svelte registry containing a `bible-text` item (the passage, inline and footnote components with shared types) and a `bible-text-skeleton` item. Items SHALL declare upstream shadcn primitives as registry dependencies and npm packages as dependencies. Items SHALL document that Bible Core must be installed from its Git release. Built items SHALL import primitives and utilities through the consumer's configured aliases, and imports between an item's own files SHALL resolve after installation.

#### Scenario: Build the registry

- **WHEN** a maintainer runs the registry build
- **THEN** one JSON file per item is written, each listing its files, dependencies and registry dependencies

#### Scenario: Install into an app

- **WHEN** an app with a `components.json` runs `shadcn-svelte add` with a built item URL
- **THEN** the item's files are written under the app's configured aliases and type check against the app's primitives

### Requirement: Workspace verification

The UI package SHALL take part in the root `build`, `typecheck`, `lint`, `format:check` and `test` commands, with automated tests covering the markup contract, the offset invariant, highlights, link toggling and ID prefixes. All dependencies in its manifest SHALL be pinned to exact versions.

#### Scenario: Root checks

- **WHEN** a contributor runs the root verification commands
- **THEN** the UI package is built, type checked and tested, and any failure gives a nonzero exit status

### Requirement: Styling hooks

The passage component SHALL expose stable data attributes for styling without changing classes:

- `data-slot="bible-text"` on the article;
- `data-slot="bible-heading"` with `data-level` and, when present, `data-marker` on headings;
- `data-slot="bible-paragraph"` with `data-marker` on paragraphs;
- `data-slot="bible-poetry"` with `data-marker` on poetry lines;
- `data-slot="bible-table"` on tables;
- `data-footnote` on each footnote trigger, without replacing the trigger's own slot attribute.

The attributes SHALL NOT change rendered text, verse markup, or offsets.

#### Scenario: Paragraph marker

- **WHEN** a passage with an `m` paragraph and a level-2 heading is rendered
- **THEN** the paragraph has `data-slot="bible-paragraph"` and `data-marker="m"`, and the heading has `data-slot="bible-heading"` and `data-level="2"`

#### Scenario: Footnote trigger

- **WHEN** a verse with a footnote is rendered
- **THEN** the trigger has `data-footnote` and keeps the popover primitive's slot attribute

### Requirement: Host-controlled words-of-Jesus color

The registry SHALL preserve its default red fallback and allow hosts to opt into inherited text color using `--bible-words-of-jesus: currentColor`. Hosts SHALL be able to apply their own conditional `.wj` color without application-specific selectors in the registry. Color choice SHALL NOT change markup, visible text, or UTF-16 offsets.

#### Scenario: Inherited and host color

- **WHEN** a host sets the variable to `currentColor` and enables or disables its own `.wj` rule
- **THEN** the words use the host color when enabled and the surrounding text color when disabled, with identical text and offsets

#### Scenario: Default

- **WHEN** no host color variable or override is supplied
- **THEN** words of Jesus retain the existing red fallback

### Requirement: Direction from passage

When the host does not pass `dir`, the passage component SHALL use the passage's translation direction. A host-supplied `dir` SHALL take precedence. When neither is set, no `dir` attribute SHALL be rendered.

#### Scenario: Right-to-left translation

- **WHEN** a passage whose translation direction is `rtl` is rendered without `dir`
- **THEN** the article has `dir="rtl"`

#### Scenario: Host override

- **WHEN** the same passage is rendered with `dir="ltr"`
- **THEN** the article has `dir="ltr"`

#### Scenario: No direction

- **WHEN** a passage without translation details is rendered without `dir`
- **THEN** the article has no `dir` attribute

### Requirement: Existing application installation

The Svelte registry SHALL support installation into an existing app configured with `#lib` aliases, compatible customized Popover and Skeleton primitives, and direct `cn` imports. Installation instructions SHALL identify required utility exports and alias configuration. A reproducible consumer fixture SHALL demonstrate successful installation without replacing those primitives and type-check the installed components.

#### Scenario: Install with existing primitives

- **WHEN** both registry items are installed into the configured fixture while declining primitive overwrites
- **THEN** customized primitive files remain byte-identical and the installed application type-checks

### Requirement: Migration boundary documentation

Documentation SHALL state that hash highlight effects and selection-to-offset controllers remain host-owned. It SHALL describe the absence of a separator after a block's final segment and the resulting HTML snapshot difference. Consumers handling continuation segments SHALL read every `[data-verse]` span and its `data-offset`, excluding `[data-verse-number]` and note triggers when measuring text.

#### Scenario: Split verse selection

- **WHEN** a host maps a selection across multiple segments
- **THEN** documented guidance uses all segment offsets and excludes verse number links and note triggers from text measurement

### Requirement: Interactive text and footnote stability

A reactive change to link rendering SHALL retain the identity of unaffected verse, highlight and footnote trigger nodes and preserve exact visible verse text and UTF-16 offsets. The link element itself may change when its element type changes. A footnote SHALL open and close by pointer and keyboard with its content outside the verse and without changing measured verse text.

#### Scenario: Toggle links on mounted decorated text

- **WHEN** links are toggled off and on in a mounted verse containing words of Jesus, a highlight and a footnote
- **THEN** unaffected verse, mark and trigger nodes remain identical and the collected text and offsets are unchanged after each toggle

#### Scenario: Keyboard-accessible portaled note

- **WHEN** a focused footnote trigger is activated by keyboard and the popover is dismissed with Escape
- **THEN** the note opens outside the verse and closes, focus returns to the trigger, and verse text and offsets remain unchanged
