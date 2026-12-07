## Why

The repository currently contains one package at its root. A pnpm workspace will make room for additional packages, such as UI libraries, while keeping Bible Core independently consumable.

## What Changes

- Move Bible Core into `packages/bible-core` and make the repository root a private workspace with shared development tooling.
- Preserve Core's package name, public exports, ESM behavior, and generated declarations.
- Provide a repeatable way to create a standalone Git release tree for an individual package and verify it with an independent pnpm consumer, without publishing to npm.
- **BREAKING**: Consumers must change their Git dependency from the monorepo's default branch to a package-specific release branch or repository and a release ref.
- Update contributor and consumer documentation for workspace commands and Git releases.

## Capabilities

### New Capabilities

- `package-workspace`: Workspace organization, package-level checks, and independent Git distribution of packages.

### Modified Capabilities

None.

## Impact

The root package manifest, pnpm workspace and lockfile, build and test scripts, Vite+ configuration, and documentation will change. Core's source, tests, package metadata, and provenance notice move under its package directory. Release output must include the notice and declarations. No UI package or npm publication is included.
