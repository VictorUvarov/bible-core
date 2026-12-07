# package-git-releases Specification

## Purpose

Provide repeatable, immutable, versioned Bible Core Git releases that independent repositories can consume.

## Requirements

### Requirement: Release a selected source version

An authorized maintainer SHALL be able to start an automated Bible Core release from a specified source commit on the main branch. The package manifest version SHALL be a valid semantic version and SHALL determine the package-specific tag `bible-core-v<version>`. The release SHALL record the source commit, artifact commit, version and verification results.

#### Scenario: Release a valid version

- **WHEN** a maintainer requests a release for an eligible source commit whose manifest version has no existing release tag and all required checks pass
- **THEN** automation publishes a standalone artifact commit and its matching package-specific tag, and reports both commit IDs and the version

#### Scenario: Reject an invalid version or source

- **WHEN** the version is invalid or the source commit is not on the main branch
- **THEN** the release fails before publishing a branch or tag

### Requirement: Protect released versions

The release process SHALL refuse to move or overwrite an existing tag or publish an artifact whose manifest version differs from its tag. Publication SHALL update the release branch and create the tag together, or leave both unchanged. Concurrent release attempts SHALL NOT overwrite one another.

#### Scenario: Tag already exists

- **WHEN** a release is requested for an existing tag
- **THEN** the process fails without changing that tag or the release branch

#### Scenario: Publication fails

- **WHEN** publishing either the branch update or the tag fails
- **THEN** neither ref is changed by that publication attempt

### Requirement: Verify before and after publication

The release process SHALL require the documented checks and an isolated Git consumer test against the generated artifact before publication. A maintainer SHALL attest that the existing distribution rights review has been completed before publication. After publication, the process SHALL test installation from the hosted tag in a fresh consumer, verify the resolved artifact commit and report failure without claiming the release is verified if that test fails.

#### Scenario: Verification fails before publication

- **WHEN** a required check, artifact verification, isolated consumer test or rights attestation fails
- **THEN** no release refs are published

#### Scenario: Hosted verification fails

- **WHEN** the tag has been published but the hosted consumer test fails
- **THEN** the release is reported as unverified and recovery instructions preserve the published tag

### Requirement: Document pinned adoption and recovery

The release documentation SHALL explain how to select and update a version, trigger and audit a release, install a tagged release from the actual repository URL, determine compatibility, and recover from a failed or incorrect release without moving a shared tag.

#### Scenario: Consumer installs a tagged version

- **WHEN** a consumer follows the documented pnpm installation example with a published tag
- **THEN** the dependency resolves to that artifact commit and the installed package exposes the existing runtime and TypeScript entry points without a monorepo checkout
