## MODIFIED Requirements

### Requirement: Adapter conformance

Every bundled adapter SHALL pass a shared conformance suite over real fixtures. For each fixture the suite SHALL check that:

- the passage has no guarantee issues;
- the book and chapter match the source, and the book is known;
- every fixture verse satisfies its declared canonical reference configuration or explicit source-numbering expectation;
- each verse's text equals an independent oracle under the fixture's explicitly stated normalization;
- the expected block and inline kinds are present;
- the footnote count matches the source;
- the text direction matches the source;
- the input is not mutated.

Each adapter SHALL also reject listed invalid inputs with a source error whose path starts with `$`. A failure SHALL name the adapter and fixture.

#### Scenario: New adapter

- **WHEN** a contributor adds an adapter to the suite with fixtures and invalid inputs
- **THEN** every check above runs for each fixture without new test code

#### Scenario: Real public-domain fixtures

- **WHEN** the suite runs
- **THEN** it covers unmodified Free Use Bible API responses for prose, poetry with titles, footnotes, words of Jesus, and right-to-left text

#### Scenario: Source verse zero

- **WHEN** a fixture declares a source-numbering expectation that includes verse 0
- **THEN** the suite checks that expectation separately from structural validation and does not reject it using positive-only canonical reference parsing

#### Scenario: Different canonical bounds

- **WHEN** a fixture supplies its own reference configuration
- **THEN** canonical references use that configuration, while fixtures without an override retain default KJV bounds
