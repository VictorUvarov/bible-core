## 1. Version and candidate validation

- [x] 1.1 Add release input and SemVer validation derived from the Bible Core manifest; test valid versions, prereleases, malformed versions, source ancestry and tag collisions.
- [x] 1.2 Extend the isolated Git consumer test to install an annotated package version tag and assert the resolved SHA, version, exports, types and notice; run `pnpm run test:git`.
- [x] 1.3 Add candidate artifact commit and tag preparation with source SHA traceability and tests for version mismatches and existing tags; verify existing release-tree tests still pass.

## 2. Automated publication

- [x] 2.1 Add a manually dispatched release workflow for a full main-branch source SHA and rights-review attestation, with pinned actions, scoped permissions and serialized releases; verify invalid input and absent attestation stop before remote writes.
- [x] 2.2 Gate publication on the existing full source checks and candidate Git consumer verification for that exact source SHA; exercise a failing check and verify publication is skipped.
- [x] 2.3 Publish the artifact branch and annotated tag atomically with a branch lease and collision checks; test success, concurrent updates, existing tags and failed atomic pushes against a temporary Git remote.
- [x] 2.4 Automate a fresh hosted tag install and verify the resolved artifact SHA and consumer checks; verify hosted failure is reported as unverified without rewriting refs.

## 3. Documentation and integration

- [x] 3.1 Update release and installation documentation with actual repository URLs, versioning and compatibility, review attestation, permissions, source/artifact traceability, hosted verification and immutable-tag recovery; check examples and links.
- [x] 3.2 Run the documented workspace checks, package archive and local Git release tests, and validate the release workflow using a non-production test remote; record results and any hosting prerequisites.
