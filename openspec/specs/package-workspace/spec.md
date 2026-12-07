# package-workspace Specification

## Purpose

Support independently consumable packages in a shared workspace, with repeatable Git-based distribution and verification.

## Requirements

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

### Requirement: Preserve Bible Core's public contract

Bible Core SHALL retain its existing package name, root and subpath exports, runtime behavior, ESM format, and TypeScript declarations after relocation.

#### Scenario: Import from an independent consumer

- **WHEN** a consumer installs a built Bible Core release and imports its root and existing subpaths
- **THEN** runtime imports and strict NodeNext TypeScript declarations resolve without monorepo aliases

### Requirement: Produce standalone Git releases

The repository SHALL provide a repeatable local procedure to produce an installable Git release tree for a selected package without npm publication and SHALL automate publication of Bible Core's versioned Git releases. Bible Core releases SHALL include built JavaScript, declarations, package documentation, and its provenance notice, and SHALL not depend on a monorepo checkout or a workspace protocol dependency.

#### Scenario: Install a release ref

- **WHEN** a consumer installs a pinned Bible Core release ref with pnpm from a standalone package release branch or repository
- **THEN** its public imports and types work in an independent project without building the monorepo

#### Scenario: Invalid release input

- **WHEN** a release is requested for an unknown or unsupported package
- **THEN** the procedure fails without producing a misleading installable release

### Requirement: Release verification and documentation

The repository SHALL document release preparation, installation, ownership transfer, migration from the old root Git dependency, and known distribution-rights limitations. Release verification SHALL exercise an actual Git dependency in an independent pnpm consumer as well as the package archive, including a tagged artifact before publication and the hosted tag after publication.

#### Scenario: Verify package before sharing

- **WHEN** a maintainer runs the documented release verification for Bible Core
- **THEN** it verifies all existing entry points, TypeScript declarations, a representative passage conversion, and inclusion of the provenance notice

#### Scenario: Distribution rights unresolved

- **WHEN** a maintainer reads the sharing instructions
- **THEN** the instructions identify the provenance notice and the unresolved rights review before distribution

### Requirement: Continuous integration

The repository SHALL run its checks on every push to `main` and every pull request, on each supported Node.js major version. The run SHALL install from the lockfile without changes, then build, type check, lint, check formatting, test, verify the package archive, verify a Git release, and validate the registries. Any failing step SHALL fail the run.

#### Scenario: Failing check

- **WHEN** a pull request introduces a lint error
- **THEN** the CI run for that pull request fails

### Requirement: Code license

The repository code SHALL be licensed under the MIT License. A `LICENSE` file SHALL exist at the repository root, and every package manifest SHALL declare `MIT`. Bible Core releases SHALL include `LICENSE`, and release verification SHALL fail without it. Documentation SHALL state that the license covers the code and not the bundled data, which keeps the terms in the provenance notice.

#### Scenario: Release includes license

- **WHEN** a maintainer builds and verifies a Bible Core Git release
- **THEN** the release contains a non-empty `LICENSE`

#### Scenario: Data scope

- **WHEN** a consumer reads the README or provenance notice
- **THEN** they learn that the bundled verse counts are not covered by the MIT License

### Requirement: Adoption documentation

The repository SHALL document the passage model and its guarantees, adapter development and conformance, component customization, the roadmap, and an integration plan for Seed Bible. Shipped docs SHALL NOT reference Bible Atlas application internals. Every TypeScript example in the documentation SHALL type check against the real public exports.

#### Scenario: Example accuracy

- **WHEN** the TypeScript examples in the docs are extracted and type checked against the workspace
- **THEN** they compile without errors

#### Scenario: No Bible Atlas internals in shipped docs

- **WHEN** a consumer reads the shipped documentation
- **THEN** it contains no Bible Atlas application file paths, component or function names, message keys, storage or markup formats, route or hash formats, alias setup, vendored-copy or drift state, or migration plan
- **AND** the `@bible-atlas/` scope, package names and registry name may remain
