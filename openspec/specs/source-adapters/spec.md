# source-adapters Specification

## Purpose

Define how source adapters convert provider data into passages, including Free Use Bible API behavior, and the shared conformance checks every bundled adapter must pass.

## Requirements

### Requirement: Free Use Bible descriptive text

The Free Use Bible adapter SHALL accept formatted text marked `descriptive`, such as a Psalm title inside verse 1. That text SHALL stay in its verse as a character span with marker `d`, wrapping any words-of-Jesus span. A `descriptive` value that is not a boolean SHALL be rejected with a located source error.

#### Scenario: Psalm title

- **WHEN** BSB Psalm 23 is converted
- **THEN** conversion succeeds, verse 1 begins with a `d` character span containing the title, and the verse text equals the API's simple-format text after removing newlines under the default projection

#### Scenario: Invalid flag

- **WHEN** formatted text has `descriptive: "yes"`
- **THEN** conversion throws a source error whose path points at that field

### Requirement: Free Use Bible footnote separators

By default, when a footnote marker sits between two words with no whitespace on either side, and the following item is not a poem line, the adapter SHALL insert one space after the note. This SHALL match the API's simple-format rule. An explicit literal concatenation option SHALL suppress inserted marker spaces, including in subtitles.

#### Scenario: Marker between words

- **WHEN** a verse contains `only`, a footnote, then `Son`
- **THEN** the verse text reads `only Son`

#### Scenario: Marker at a boundary

- **WHEN** a footnote ends a verse, follows whitespace, or precedes a poem line
- **THEN** no space is inserted

#### Scenario: Literal note boundary

- **WHEN** literal concatenation is selected for a marker between non-whitespace characters
- **THEN** no space is inserted and words-of-Jesus boundaries remain attached to their original text

### Requirement: Free Use Bible translation details

When the source translation has a string ID, the adapter SHALL fill the passage's translation details from its ID, name, language and text direction. The existing translation metadata SHALL be kept unchanged.

#### Scenario: Arabic translation

- **WHEN** an Arabic Van Dyck chapter is converted
- **THEN** the passage's translation direction is `rtl`

### Requirement: Adapter conformance

Every bundled adapter SHALL pass a shared conformance suite over real fixtures. For each fixture the suite SHALL check that:

- the passage has no guarantee issues;
- the book and chapter match the source, and the book is known;
- every fixture verse satisfies its declared canonical reference configuration or explicit source-numbering expectation;
- each verse's text equals an independent oracle under explicitly documented normalization, such as removing provider newlines for the default Free Use Bible projection;
- the expected block and inline kinds are present;
- the footnote count matches the source;
- the text direction matches the source;
- the input is not mutated.

Each adapter SHALL also reject listed invalid inputs with a source error whose path starts with `$`. A failure SHALL name the adapter and fixture.

#### Scenario: New adapter

- **WHEN** a contributor adds an adapter to the suite with fixtures and invalid inputs
- **THEN** every check above runs for each fixture without new test code

#### Scenario: Real licensed fixtures

- **WHEN** the suite runs
- **THEN** it covers unmodified Free Use Bible API responses for prose, poetry with titles, footnotes, words of Jesus, and right-to-left text

#### Scenario: Source verse zero

- **WHEN** a fixture declares a source-numbering expectation that includes verse 0
- **THEN** the suite checks that expectation separately from structural validation and does not reject it using positive-only canonical reference parsing

#### Scenario: Different canonical bounds

- **WHEN** a fixture supplies its own reference configuration
- **THEN** canonical references use that configuration, while fixtures without an override retain default KJV bounds

### Requirement: Free Use Bible text projection

The adapter SHALL offer an opt-in projection that represents simple-format line and paragraph separators as a single space in verse text while preserving structural layout blocks. Existing behavior without the option SHALL remain unchanged. The projection and note-spacing options SHALL be independently selectable. Inserted text SHALL participate in UTF-16 offsets and SHALL NOT be duplicated at block boundaries.

#### Scenario: BSB Psalm 23 poetry

- **WHEN** the BSB Psalm 23 formatted fixture is projected with simple separators and compared to its simple fixture with line breaks converted to spaces
- **THEN** verse 1 contains `shepherd; I`, verse 3 contains `righteousness for`, and `He leads` in verse 2 starts at UTF-16 offset 40

#### Scenario: Default projection

- **WHEN** the same fixture is converted with no options
- **THEN** verse 2 has `He leads` at offset 39 and all prior text and layout behavior is retained

#### Scenario: Multilingual literal note spacing

- **WHEN** literal note spacing is selected for Tamil Genesis 1:2 and Ukrainian Genesis 25:30
- **THEN** verse text contains respectively `அசைவாடிக்கொண்டிருந்தார்` and `Єдом.` and word-of-Jesus spans and UTF-16 offsets match the chosen text

### Requirement: Explicit text conformance normalization

Conformance checks and passage documentation SHALL identify newline removal in the existing normalized comparison and SHALL distinguish it from exact-text checks for each new mode.

#### Scenario: Exact text checks

- **WHEN** the new projection and spacing policies are tested
- **THEN** tests compare complete expected verse text and UTF-16 offsets without silently normalizing the actual text

### Requirement: Single verse starts

Each adapter SHALL reject a repeated verse start within a chapter with a source error at the repeated item's `number` path. The USJ adapter SHALL treat distinct suffix labels such as `1a` and `1b` as one numeric verse. Both segments SHALL keep their identities and text. Only the first SHALL have `start: true`. Suffixes SHALL compare case-insensitively, in duplicate checks and in bridge order.

A USJ verse label SHALL also be rejected when its range overlaps a range covered by a different numeric verse. Coverage ignores suffixes, so `4b` after the bridge `3-4a` is rejected. A suffix continuation within the same numeric verse, such as `3b` after `3a-4`, SHALL be accepted. A plain label followed by a suffixed label of the same number, such as `3` then `3a`, SHALL be accepted as one start and a continuation. USJ label and coverage tracking SHALL reset at each chapter.

#### Scenario: Repeated USJ label

- **WHEN** a USJ chapter contains verse label `1` twice
- **THEN** conversion throws a source error whose path ends in the second marker's `.number`

#### Scenario: Suffix labels

- **WHEN** a USJ chapter contains verse labels `1a` and `1b`
- **THEN** both segments have verse 1, the `1a` segment starts the verse, and the `1b` segment continues it

#### Scenario: Repeated Free Use Bible verse

- **WHEN** a Free Use Bible chapter contains verse number 1 twice
- **THEN** conversion throws a source error at the second item's `.number` path

#### Scenario: Overlapping bridge

- **WHEN** a USJ chapter contains verse label `3-4` followed by `4`
- **THEN** conversion throws a source error whose path ends in the second marker's `.number`

#### Scenario: Bridge ending mid-verse

- **WHEN** a USJ chapter contains verse label `3-4a` followed by `4b`
- **THEN** conversion throws a source error whose path ends in the second marker's `.number`

#### Scenario: Suffix continuation in a bridge

- **WHEN** a USJ chapter contains verse labels `3a-4`, `3b` and `5`
- **THEN** conversion succeeds, verse 3 starts once, and verse 5 starts

#### Scenario: Suffix case

- **WHEN** a USJ chapter contains verse label `2a` followed by `2A`
- **THEN** conversion throws a source error whose path ends in the second marker's `.number`

#### Scenario: Chapter reset

- **WHEN** a USJ document has verse 1 in chapter 1 and in chapter 2
- **THEN** conversion succeeds and each chapter's verse 1 starts

### Requirement: USJ marker children

The USJ adapter SHALL reject nonempty `content` on chapter and verse markers with a source error at the marker's `.content` path. Absent or empty `content` SHALL be accepted. Book marker content is the `\id` description; it SHALL be accepted and omitted from the passage.

#### Scenario: Verse children

- **WHEN** a verse marker has `content: ["x"]`
- **THEN** conversion throws a source error whose path ends in that marker's `.content`

#### Scenario: Book description

- **WHEN** the book marker has `content: ["Test book description"]`
- **THEN** conversion succeeds and the passage is unchanged

### Requirement: Free Use Bible identifiers

The Free Use Bible adapter SHALL reject an empty `book.id`, or an empty string `translation.id`, with a source error at that field.

#### Scenario: Empty book id

- **WHEN** a response has `book.id` set to `""`
- **THEN** conversion throws a source error at `$.book.id`

#### Scenario: Empty translation id

- **WHEN** a response has `translation.id` set to `""`
- **THEN** conversion throws a source error at `$.translation.id`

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
