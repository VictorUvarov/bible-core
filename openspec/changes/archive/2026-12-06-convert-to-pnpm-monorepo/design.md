## Context

The root manifest currently describes `@bible-atlas/bible-core`, whose exports point to `dist`. A `prepare` script builds it for Git installs. The packed-consumer test checks the six export paths, NodeNext declarations, and a fixture, but does not exercise a Git dependency. The package has no runtime dependencies. Its documentation and notice currently live under root `docs/`.

## Goals / Non-Goals

**Goals:** Allow workspace development and produce a package-root Git tree that can be installed without the workspace or a build during consumer installation.

**Non-Goals:** Create a UI package, publish to npm, provision GitHub infrastructure, or resolve outstanding distribution rights.

## Decisions

### Workspace layout and tools

Use a private root manifest and `packages/*` in `pnpm-workspace.yaml`; move Core's source, tests, build configuration, scripts, package documentation, and notice into `packages/bible-core`. Keep Vite+, Fallow, TypeScript, and shared formatting at the root; adjust test discovery and Fallow entries for package paths. Package-specific build and test commands remain runnable through pnpm filters, with root commands aggregating applicable packages. This avoids placing future packages inside a package artifact. Keeping Core at the root would preserve its current Git URL but complicate independent package layouts.

### Release tree

Build and pack Core in the workspace, then derive a standalone release directory from the packed package contents. It contains a package manifest at its root, built JS and declarations, and docs including the notice. Generate release metadata that does not require the source-only `prepare` script or development dependencies, and reject unresolved `workspace:` runtime or peer dependencies rather than silently shipping an unusable package. Provide a local, non-pushing command to create or export this tree; a maintainer can commit it to a dedicated branch or repository and tag a release. The same process can support future packages only when their dependency handling is explicitly supported. Publishing source subdirectories directly was rejected because a Git install resolves the repository root; npm publication is outside scope.

### Verify the actual consumer path

Keep the archive consumer test, updating path assumptions and retaining all current assertions. Add an isolated local Git repository and commit containing the release tree, then install its pinned commit using pnpm in another temporary consumer. Verify all six ESM entry points, strict NodeNext type resolution, representative adapter output, and the notice. Isolate Git and package manager state, avoid relying on local workspace aliases or preexisting outputs, and clean temporary files. A network-backed GitHub smoke test is documented for when a release is hosted; the local Git test is deterministic and does not require a remote. Do not claim a real GitHub install has passed unless it actually has.

## Risks / Trade-offs

- [Git installation changes] → Document the new release ref and migration; preserve package name and exports.
- [Stale or incomplete output] → Build from a clean output directory and validate release contents before Git consumer testing.
- [Workspace dependency leakage] → Fail release generation on unsupported workspace protocol dependencies and document future dependency requirements.
- [Unresolved rights] → Keep the notice in releases and require a rights review before sharing; release generation does not settle licensing.
- [Git dependency behavior varies with pnpm configuration] → Test an isolated pinned Git install and document a real hosted smoke test before sharing.

## Migration Plan

Move the existing package and update root tools and scripts, then verify the workspace, archive, and isolated Git release. Prepare a release tree locally and review rights before a maintainer creates or updates a release branch or repository. Consumers change the Git URL/ref; their imports stay unchanged. To roll back, restore the prior root package layout and continue using the previous repository ref. No remote branch is created or modified as part of local verification.
