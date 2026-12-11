# bible-text-package Specification

## Purpose

Provide an installable passage renderer for Bible Core passages, with a documented DOM and UTF-16 offset contract and host callbacks, so applications such as Seed Bible can replace their own chapter renderers instead of maintaining copies.

## Requirements

### Requirement: Installable package

The repository SHALL provide a package named `@bible-atlas/bible-text` that installs into an independent project as built ESM with TypeScript declarations. It SHALL export the passage component, the inline component and their public types from its root entry, and an optional stylesheet from `./styles.css`. It SHALL declare React and Bible Core as peer dependencies. It SHALL NOT require Tailwind, shadcn, Radix, an icon library or any consumer path alias, and SHALL NOT import application modules. Its manifest SHALL declare the MIT license and pin all dependencies to exact versions.

#### Scenario: Install from a packed archive

- **WHEN** the package and Bible Core are packed and installed from archive files into a fresh project with no monorepo checkout
- **THEN** the root entry and `./styles.css` resolve, and strict TypeScript type checking of an import succeeds

#### Scenario: No styling framework

- **WHEN** a passage is rendered without the package stylesheet or any utility-class framework
- **THEN** all verse text, headings, verse numbers and footnote triggers are present, and the offset contract holds

### Requirement: Preact consumption

The package SHALL render correctly in a Preact application that aliases React to Preact's compatibility layer, for both string rendering and mounting into a DOM. The markup and offset contract SHALL be identical to React rendering of the same passage and props.

#### Scenario: Preact string render

- **WHEN** a decorated chapter with a footnote is rendered to a string under Preact's compatibility layer and parsed into a DOM
- **THEN** every segment satisfies the offset contract, and the verse attributes match React's output for the same input

#### Scenario: Preact mounted interaction

- **WHEN** the same chapter is mounted under Preact and a verse's text is clicked
- **THEN** the host's verse click callback receives that verse

### Requirement: Passage rendering

The passage component SHALL render every Bible Core block kind (headings, paragraphs, poetry lines with their indent level, tables and line breaks) in passage order inside one `article`. Within verses it SHALL render emphasis, character spans, words of Jesus, links, line breaks, notes, presentation spaces and host highlights. It SHALL use logical (inline-start) properties for poetry indentation, and SHALL take its direction from the host or else from the passage's translation details.

#### Scenario: Mixed chapter

- **WHEN** a passage with a heading, a paragraph, poetry at two indents, a verse bridge, words of Jesus, a footnote and a highlight is rendered
- **THEN** each block appears once in order, the bridge is labeled with its range, and the highlighted run is marked with the highlight's ID

### Requirement: Segment markup and anchors

Each verse segment SHALL render as an element carrying `data-verse` (its start verse), `data-verses` (every covered verse, separated by spaces) and `data-offset` (the segment's UTF-16 offset within the verse text). Only a verse's start segment SHALL carry an `id` (configurable prefix plus verse number, default `v`) and a verse number. Consecutive segments in a block SHALL be separated by exactly one space text node placed outside the segments. Hosts SHALL NOT be able to override these attributes.

#### Scenario: Verse across poetry lines

- **WHEN** a verse spans three poetry lines
- **THEN** three segments share its `data-verse`, only the first has an `id` and a verse number, and their `data-offset` values equal the Core segment offsets

#### Scenario: Host attempts to override

- **WHEN** a host's segment attribute callback returns `data-offset`, `data-verse` or `id`
- **THEN** the rendered values are still those defined by the contract

### Requirement: Text offset contract

For each segment, the text nodes inside it, excluding descendants of `[data-verse-number]`, `[data-bible-note]` and `[data-bible-space]`, SHALL concatenate to exactly the segment's visible text as Bible Core defines it. Concatenating the segments of a verse in document order SHALL equal Bible Core's `verseText` for that verse, and host highlight offsets SHALL be interpreted in that text. Verse numbers, notes, presentation spaces, highlights, links and host-rendered content SHALL NOT add or remove offset characters. The renderer SHALL wrap host-rendered verse numbers and notes in those excluded elements, whatever the host returns. The contract SHALL be documented with an example that maps a DOM position to a verse offset.

#### Scenario: Notes and presentation spaces

- **WHEN** a Free Use Bible chapter converted with presentation note spacing is rendered, and a verse has a note between `only` and `Son`
- **THEN** the rendered text reads `only`, the note, a space and `Son`, while the collected offset text equals `verseText` and contains `onlySon`

#### Scenario: Host note with text

- **WHEN** a host note renderer returns an element containing visible text
- **THEN** that text is inside `[data-bible-note]` and the collected offset text is unchanged

#### Scenario: Highlight after a note

- **WHEN** a highlight starts at the offset of `Son` in that verse
- **THEN** the marked run begins with `Son` and does not include the space or the note

### Requirement: Host integration

The passage component SHALL accept plain data and callbacks only. In addition to labels, link transforms and the existing heading, mark, note and link renderers, it SHALL accept:

- a per-segment attribute callback whose class and style merge with the renderer's own;
- a verse-number renderer;
- a single verse click callback that receives the segment's start verse, covered verses and segment, and is not called for clicks inside notes, links or the verse number.

It SHALL hold no application state and SHALL perform no fetching, navigation or persistence.

#### Scenario: Host verse state

- **WHEN** a host marks selected verses through the segment attribute callback
- **THEN** every segment of those verses carries the host's class and the contract attributes are unchanged

#### Scenario: Click on a footnote

- **WHEN** the user activates a footnote trigger inside a verse
- **THEN** the verse click callback is not called

### Requirement: Default footnote

Without a host note renderer, each note SHALL render as a labeled button trigger with `data-footnote` that reveals the note content without JavaScript, inside the excluded note element. IDs used to connect the trigger and content SHALL be deterministic and unique within the passage for a given ID prefix.

#### Scenario: Server-rendered note

- **WHEN** a chapter with two notes in one verse is rendered to a string
- **THEN** each trigger references a distinct content element by ID, and rendering again produces identical IDs

### Requirement: Default styles

The optional stylesheet SHALL use zero-specificity selectors and CSS custom properties for words of Jesus color, verse number appearance and poetry indent, so host styles override it without `!important`. It SHALL NOT change text content or offsets.

#### Scenario: Host override

- **WHEN** a host sets its own verse-number color with a single class selector
- **THEN** the host color applies

### Requirement: Cross-repository trial

The repository SHALL provide a documented command that builds and packs Bible Core and the package into archive files without publishing a release. It SHALL also document exact install and import commands for a pnpm consumer, the required styles, and a minimal Preact example with a decorated chapter, a footnote and a verse click callback that type-checks against the real exports. Trial documentation SHALL list which Seed Bible renderer functions a trial can replace, the integration work that remains, and the known differences from Seed Bible's current rendering.

#### Scenario: Pack for a trial

- **WHEN** a maintainer runs the trial pack command
- **THEN** two archive files are produced, and installing them in a fresh pnpm project with Core pinned by override renders the example chapter

#### Scenario: Example accuracy

- **WHEN** the documented Preact example is type checked
- **THEN** it compiles without errors
