## Context

`scripts/release-tree.mjs` produces a built, verified Core package tree; `test:git` installs it from a temporary repository by SHA. The release guide describes manual publication to an artifact branch or repository and a separate hosted smoke test. CI checks the source on three Node major versions. The UI packages are source registries and are outside this change.

## Goals / Non-Goals

**Goals:** Keep existing Core exports and local release generation, while making versioned publication reproducible, auditable, and consumable from the existing GitHub repository.

**Non-Goals:** npm publication, automatic version bumps, UI package releases, automatic determination of distribution rights, or rewriting previously published tags.

## Decisions

1. Use a manually dispatched GitHub Actions workflow with a full source SHA and an explicit rights-review attestation. Fetch main history and verify the SHA is an ancestor of main; check out exactly that SHA, run the full documented verification matrix or require equivalent successful checks for that exact SHA, and generate the release from that checkout. Manual dispatch provides a deliberate release boundary and avoids publishing every merge. A tag-triggered source workflow is unsuitable because the consumer tag must point at the built artifact, not the source.
2. Treat `packages/bible-core/package.json` as the version authority, updated and reviewed on main before release. Accept valid SemVer including prereleases; derive `bible-core-v<version>` and check both local and remote tags. Document normal SemVer compatibility and prerelease selection. Automatic changelog/version management is deferred.
3. Publish the generated package tree as the root of an artifact commit on `release/bible-core` in the same repository and create an annotated package tag on that commit. Include the source SHA and version in the commit message and workflow summary, and record verification results in the run. Update branch and tag with one atomic push, use a lease against the fetched branch tip, serialize workflow runs, and fail if atomic push is unsupported or the tag exists. Do not force-update tags. This supports ordinary pnpm Git dependencies and avoids maintaining a second repository; source refs remain intact.
4. Extend the existing local Git consumer test to create and install an annotated tag, checking the installed manifest version, resolved commit, entry points, types and notice. Run it on the candidate before pushing, then run a fresh hosted HTTPS install pinned to the published tag with isolated cache and assert its resolved SHA against the artifact commit. Failure after publication reports an unverified release and retains its immutable tag; a corrected release requires a new version. Hosted access and repository permissions are prerequisites, not substitutes for the local test.
5. Use least-privilege `contents: write` only in the publishing job, pin actions consistently with CI, and prevent untrusted source from obtaining publishing credentials. A false or missing rights attestation stops before any remote writes. Preserve the existing manual rights review and documentation.

## Risks / Trade-offs

- [Rights review is a human judgment] → Require an explicit attestation and retain the provenance notice and review instructions.
- [Hosted smoke test fails after atomic publication] → Report the release as unverified, retain refs, investigate, and issue a new version for a correction.
- [Branch protection or host restrictions prevent atomic pushes] → Fail without partial publication and document the required release-branch and tag permissions.
- [Artifact and source commits differ] → Record both SHAs in the annotated tag or artifact commit and workflow summary.

## Migration Plan

Configure the workflow and release-branch permissions, then release a reviewed version that does not collide with any existing tag. Verify the hosted install and update examples to the actual repository URL. Existing pinned refs remain usable. If automation fails, disable the workflow and use the documented manual process for a new version; do not move a published tag.
