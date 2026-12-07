## ADDED Requirements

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
