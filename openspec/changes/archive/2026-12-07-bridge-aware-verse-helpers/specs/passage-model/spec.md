## ADDED Requirements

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
