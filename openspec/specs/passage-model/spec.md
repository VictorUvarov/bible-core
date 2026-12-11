# passage-model Specification

## Purpose

Define the provider-independent `Passage` contract that adapters produce and components render, including typed translation details and a checker for its documented guarantees.

## Requirements

### Requirement: Typed translation details

A passage SHALL be able to carry optional translation details: a required non-empty `id`, and optional `name`, `language` and `direction`. `direction` SHALL be `ltr` or `rtl`. Passages without translation details SHALL remain valid.

#### Scenario: Passage with translation

- **WHEN** an adapter receives a source that names a translation with an ID, name, language and right-to-left direction
- **THEN** the passage exposes those values in its translation details

#### Scenario: Passage without translation

- **WHEN** a passage has no translation details
- **THEN** it is still a valid passage and consumers fall back to their own defaults

### Requirement: Passage guarantee checker

Bible Core SHALL export a function that accepts any value and returns every broken passage guarantee, in document order. Each issue SHALL include a JSONPath-like location starting with `$` and a message. A passage that meets every guarantee SHALL produce no issues. The checker SHALL NOT throw for malformed input.

The checker SHALL report:

- a missing or empty book code, or a chapter that is not a positive integer;
- translation details without an ID, or with a direction other than `ltr` or `rtl`;
- a verse that starts more than once, or continues before its start segment;
- a verse whose coverage, including any bridge end, overlaps verses covered by a different verse;
- a verse identity whose start differs from the segment's verse, or whose end precedes it;
- a poetry indent outside 1–4;
- a heading whose text differs from the visible text of its content;
- an empty character marker, a non-string link target, or an unknown block or inline kind;
- a table cell span that is not a positive integer.

#### Scenario: Valid passage

- **WHEN** a passage produced by any bundled adapter from a bundled fixture is checked
- **THEN** no issues are returned

#### Scenario: Located issue

- **WHEN** the second segment of the first block continues verse 3 before verse 3 has started
- **THEN** one issue is returned with path `$.blocks[0].verses[1].start` and a message naming verse 3

#### Scenario: Not an object

- **WHEN** `null`, a string or an array is checked
- **THEN** a single issue at `$` is returned and nothing is thrown

### Requirement: Verse coverage lookup and selection

Bible Core SHALL expose opt-in helpers that resolve a covered verse number to its owning start segment or identity and select unique verse groups overlapping requested verse numbers. Groups SHALL be returned in passage order with all continuation segments, including table segments, and no duplicated bridge group. Absent coverage SHALL produce no match. Existing `verseText` and `decoratePassage` start-key semantics SHALL remain unchanged.

#### Scenario: Bridge and continuations

- **WHEN** verse 12 is resolved in a passage with an 11–12 bridge split across blocks
- **THEN** the result identifies start verse 11 and selecting both 11 and 12 yields that complete group once

#### Scenario: Highlighting a bridge

- **WHEN** a highlight covers part of the bridge's combined text
- **THEN** the range is supplied under start key 11 and uses UTF-16 offsets over the combined text, including continuations

#### Scenario: Missing coverage

- **WHEN** a requested verse is absent
- **THEN** lookup returns no match and selection omits it

### Requirement: Presentation space inline

The passage model SHALL include a zero-width `space` inline that renderers display as one space but that is not part of verse text. Bible Core's visible-text, verse-text and decoration functions SHALL treat it like a note: it contributes no characters, is never split or annotated, and does not shift UTF-16 offsets. The guarantee checker SHALL accept it. Passages that contain no `space` inlines SHALL keep their existing text and offsets.

#### Scenario: Offsets around a space

- **WHEN** a verse's content is `only`, a note, a `space` and `Son`
- **THEN** its verse text is `onlySon`, and a range covering offsets 4–7 decorates `Son`

#### Scenario: Checker accepts space

- **WHEN** a passage containing `space` inlines in verses and headings is checked
- **THEN** no issue is reported for them

#### Scenario: Passages without spaces

- **WHEN** a passage without `space` inlines is decorated
- **THEN** segment offsets and decorated text are identical to the previous behavior
