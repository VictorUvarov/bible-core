# verse-selections Specification

## Purpose

Parse and format comma-separated verse lists such as `1-3,5`, so applications can store verse selections in URLs and settings in a shared format.

## Requirements

### Requirement: Parse verse selections

Bible Core SHALL parse a selection of positive verse numbers and ascending ranges separated by commas, with no whitespace. The result SHALL be the selected verse numbers, sorted and without duplicates. Parsing SHALL accept an optional verse count; a selection naming a verse above it SHALL be rejected. Malformed input SHALL return `null` and SHALL NOT throw.

#### Scenario: Ranges and singles

- **WHEN** `3-5,1,4` is parsed
- **THEN** the result is `[1, 3, 4, 5]`

#### Scenario: Out of bounds

- **WHEN** `1-40` is parsed with a verse count of 31
- **THEN** the result is `null`

#### Scenario: Malformed input

- **WHEN** `0`, `5-3`, `1,,2`, `1 - 3` or an empty string is parsed
- **THEN** the result is `null`

### Requirement: Format verse selections

Bible Core SHALL format a list of verse numbers as the shortest selection string, collapsing consecutive verses into ranges. Input order and duplicates SHALL NOT affect the output. Formatting and then parsing SHALL return the sorted unique verses.

#### Scenario: Collapse runs

- **WHEN** `[5, 1, 2, 3, 3]` is formatted
- **THEN** the result is `1-3,5`
