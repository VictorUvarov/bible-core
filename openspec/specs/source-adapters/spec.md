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
