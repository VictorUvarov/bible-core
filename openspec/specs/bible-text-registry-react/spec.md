# bible-text-registry-react Specification

## Purpose

Provide copy-in React components, distributed as a shadcn registry, that render Bible Core passages with the same DOM and offset contract as the Svelte registry, so React apps can store and restore highlights and selections the same way Svelte apps do.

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

Each verse segment SHALL render as a `span` with `data-verse` set to its start verse, `data-verses` listing every verse number it covers separated by spaces, and `data-offset` set to the segment's offset within the verse text. Only the segment that starts a verse SHALL carry an `id` (the configured prefix followed by the verse number, default prefix `v`) and a leading verse-number link marked `data-verse-number`. Within a block, exactly one space text node SHALL separate consecutive verse spans, placed outside the spans. This markup SHALL match the Svelte registry's markup for the same passage and options, so host code that reads one also reads the other.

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

For every verse span, the non-empty text nodes inside it, excluding descendants of the verse-number element, note elements (`[data-bible-note]`) and presentation spaces (`[data-bible-space]`), SHALL concatenate to exactly the visible text of that segment. Concatenating every span of a verse in document order SHALL equal Bible Core's `verseText` for that verse. Highlights, links, words of Jesus, footnotes, presentation spaces and host-rendered notes SHALL NOT add or remove characters. This SHALL hold for both server-rendered and client-rendered output.

#### Scenario: Decorated verse

- **WHEN** a verse with a link, a footnote, words of Jesus and two overlapping highlights is rendered
- **THEN** the text collected from its spans equals `verseText(passage, verse)`

#### Scenario: Server-rendered markup

- **WHEN** a passage is rendered to an HTML string on the server and parsed into a DOM
- **THEN** the offset invariant holds, ignoring comment nodes the renderer inserts between adjacent text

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

The components SHALL render emphasis as `em`, line breaks as `br`, character spans with their marker in `data-char`, words of Jesus with the `wj` class, and footnotes as an icon-only trigger that opens the note in a popover rendered outside the verse span. Entity links SHALL render as `a[data-entity-link]` with a host-transformed `href`; when links are disabled they SHALL render as plain text containers with the same text. A standalone inline component SHALL render the content of a single verse with the same rules.

#### Scenario: Links disabled

- **WHEN** a passage with entity links is rendered with links disabled
- **THEN** no `a[data-entity-link]` is present and the verse text is unchanged

#### Scenario: Localised link

- **WHEN** the host passes a link transform that prefixes `/es`
- **THEN** every entity link `href` carries the prefix, including links inside footnote content

#### Scenario: Footnote

- **WHEN** a verse contains a note
- **THEN** an icon trigger with the configured accessible label appears in place, contains no text nodes, and activating it shows the note text

### Requirement: Host injection

All user-visible strings (verse-range labels, highlight labels, footnote label, loading labels), link URLs, verse-number hrefs, scripture language and direction SHALL be configurable by the host. The components SHALL provide English defaults and SHALL NOT import application modules. Hosts SHALL be able to override heading, mark, footnote and link rendering, and SHALL be able to pass standard `article` attributes to the passage component.

#### Scenario: Custom labels

- **WHEN** the host supplies a footnote label and a verse-range label function
- **THEN** the rendered accessible labels use the supplied text

#### Scenario: Custom mark rendering

- **WHEN** the host supplies its own mark renderer
- **THEN** it receives the covering highlights and the run's content, and the offset invariant still holds when the renderer preserves that content

### Requirement: Server component compatibility

The passage, inline and skeleton components SHALL render without client-only APIs, so a React Server Components host can render them on the server. Only the footnote popover SHALL require client rendering, and the props passed into it SHALL be serialisable apart from rendered React content.

#### Scenario: Server-only render

- **WHEN** a passage with notes, highlights and links is rendered to a string on the server with host-supplied label and link functions
- **THEN** rendering succeeds, the footnote triggers are present, and no function prop is required by the client component

### Requirement: Shared global styles

The registry SHALL provide zero-specificity styles for words of Jesus (`.wj`, coloured through `--bible-words-of-jesus` with a fallback), `.verses-dimmed`, `.verse-target` and `.verse-target-single`, delivered to the consuming app on install, so app stylesheets override them without `!important`.

#### Scenario: Install adds styles

- **WHEN** the `bible-text` item is installed into an app
- **THEN** the app's global stylesheet contains the zero-specificity rules, with the `.verse-target` rule after the dimming rule

### Requirement: Loading placeholder

The registry SHALL provide a loading placeholder that announces itself as busy to assistive technology, includes a configurable screen-reader label, and renders the same fixed layout on every render.

#### Scenario: Server and client render

- **WHEN** the placeholder is rendered on the server and then hydrated
- **THEN** the markup matches and the region is marked `aria-busy="true"` with a polite live region

### Requirement: Registry distribution

The repository SHALL be a shadcn GitHub source registry: a `registry.json` at the repository root SHALL define a `bible-text` item (the passage, inline and footnote components with shared types) and a `bible-text-skeleton` item. The `bible-text` item's renderer files SHALL be sourced from the installable Bible Text package, so the repository keeps one renderer implementation. Only the popover footnote and the registry's styled wrapper SHALL come from the React UI package. Consumers SHALL be able to install either item from a pinned Git ref with no registry server or committed generated JSON, and SHALL keep importing the passage component from the same installed path as before. Items SHALL declare upstream shadcn primitives as registry dependencies and npm packages as dependencies. Items SHALL document that Bible Core must be installed from its Git release. Installed files SHALL import primitives and utilities through the consumer's configured aliases, and imports between an item's own files SHALL resolve after installation.

#### Scenario: Validate the registry

- **WHEN** a maintainer runs the shadcn registry validation against the repository root
- **THEN** it passes, and every file path an item references exists in the repository

#### Scenario: Install from GitHub

- **WHEN** a React app with a `components.json` runs `shadcn add VictorUvarov/bible-core/bible-text#<ref>` for a ref that contains the registry
- **THEN** the item's files are written under the app's configured aliases and type check against the app's primitives

#### Scenario: Pinned ref

- **WHEN** a consumer installs with a tag or full commit SHA
- **THEN** the installed source is the source at that ref, whatever is on the default branch

#### Scenario: Single renderer source

- **WHEN** the registry's `bible-text` item is inspected
- **THEN** its passage and inline renderer files are paths inside the Bible Text package, and no other copy of that renderer exists in the repository

### Requirement: Workspace verification

The React UI package and the Bible Text package SHALL take part in the root `build`, `typecheck`, `lint`, `format:check` and `test` commands. Automated tests SHALL cover the markup contract, the offset invariant, highlights, link toggling, ID prefixes and the skeleton, together with the registry wrapper's popover footnote. All dependencies in their manifests SHALL be pinned to exact versions.

#### Scenario: Root checks

- **WHEN** a contributor runs the root verification commands
- **THEN** both packages are built, type checked and tested, and any failure gives a nonzero exit status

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

### Requirement: Interactive text and footnote stability

A reactive change to link rendering SHALL retain the identity of unaffected verse, highlight and footnote trigger nodes and preserve exact visible verse text and UTF-16 offsets. The link element itself may change when its element type changes. A footnote SHALL open and close by pointer and keyboard with its content outside the verse and without changing measured verse text.

#### Scenario: Toggle links on mounted decorated text

- **WHEN** links are toggled off and on in a mounted verse containing words of Jesus, a highlight and a footnote
- **THEN** unaffected verse, mark and trigger nodes remain identical and the collected text and offsets are unchanged after each toggle

#### Scenario: Keyboard-accessible portaled note

- **WHEN** a focused footnote trigger is activated by keyboard and the popover is dismissed with Escape
- **THEN** the note opens outside the verse and closes, focus returns to the trigger, and verse text and offsets remain unchanged
