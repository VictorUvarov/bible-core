## MODIFIED Requirements

### Requirement: Workspace package development

The repository SHALL provide a pnpm workspace with Bible Core under `packages/bible-core`, support additional packages under `packages/`, and provide root commands for building, type checking, formatting, linting, and testing applicable packages. The root formatting command and its check SHALL cover TypeScript, JavaScript, JSON, CSS, Markdown and Svelte component sources in every workspace package, excluding build output and dependencies. Formatted output SHALL follow the repository's `.editorconfig` settings for charset, line endings, indentation and final newline, and SHALL wrap at the repository's configured line width. Formatting Svelte components SHALL NOT change the text or DOM structure they render.

#### Scenario: Run workspace checks

- **WHEN** a contributor installs workspace dependencies and runs the documented root checks
- **THEN** the checks include Bible Core and report failures with a nonzero exit status

#### Scenario: Add a package

- **WHEN** a contributor adds a valid package under `packages/`
- **THEN** pnpm discovers it as a workspace member

#### Scenario: Unformatted Svelte component

- **WHEN** a `.svelte` file in a workspace package does not match the formatter's output and a contributor runs the root format check
- **THEN** the check lists that file and exits with a nonzero status

#### Scenario: Format Svelte components

- **WHEN** a contributor runs the root format command
- **THEN** Svelte components are rewritten with two-space indentation, LF line endings, a final newline, and script, markup and style content wrapped at the configured line width

#### Scenario: Formatting preserves rendered verse text

- **WHEN** the root format command has been run over the Svelte components
- **THEN** the `ui-svelte` tests that check rendered verse text, UTF-16 offsets and separator whitespace still pass without changes to the tests
