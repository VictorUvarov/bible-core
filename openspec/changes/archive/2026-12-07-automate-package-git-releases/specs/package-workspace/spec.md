## MODIFIED Requirements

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
