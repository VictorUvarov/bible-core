## ADDED Requirements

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
