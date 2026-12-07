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
