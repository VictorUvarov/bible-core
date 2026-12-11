## ADDED Requirements

### Requirement: Free Use Bible presentation spacing

The Free Use Bible adapter SHALL accept `presentation` as a note-spacing policy. Under this policy, wherever the adapter would insert a space after a note under the default policy, and before a formatted text part whose text touches the preceding verse text with no whitespace and that does not start a poem line, it SHALL insert a `space` inline instead of text. The resulting verse text SHALL equal the concatenation of the source's text parts with no separators. The default and literal policies SHALL keep their existing output, and the policy SHALL remain independent of separator projection.

#### Scenario: Note between words

- **WHEN** BSB John 3:16 is converted with presentation spacing
- **THEN** a `space` follows the note before `Son`, and the verse text contains `onlySon`

#### Scenario: Words-of-Jesus boundary

- **WHEN** BSB John 3:3 is converted with presentation spacing
- **THEN** a `space` precedes the words-of-Jesus span, and the verse text contains `replied,“Truly`

#### Scenario: Poem line start

- **WHEN** BSB Psalm 23:1 is converted with presentation spacing
- **THEN** no `space` is inserted before either poem line, including after the note that precedes the second line

#### Scenario: Source text equivalence

- **WHEN** every bundled Free Use Bible fixture is converted with presentation spacing
- **THEN** each verse's text equals the concatenation of that verse's string and formatted text parts in the source

#### Scenario: Unknown policy

- **WHEN** `noteSpacing` is `"spaces"`
- **THEN** conversion throws a source error at `$.options.noteSpacing`
