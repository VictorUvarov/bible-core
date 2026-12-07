## Why

Consumers need stable, tagged Bible Core versions they can pull into other repositories. Bible Core currently requires a manual artifact release.

## What Changes

- Automate package-specific Bible Core Git releases from reviewed source commits.
- Publish Bible Core as an installable standalone artifact at an immutable version tag.
- Validate versions, release contents, independent consumer installation, and existing tags before publishing; document version selection, compatibility, recovery, and consumption.
- Preserve provenance review and the existing public contracts; do not publish to npm.

## Capabilities

### New Capabilities

- `package-git-releases`: Automated, versioned publication and consumption of Bible Core through Git.

### Modified Capabilities

- `package-workspace`: Automate publication and tagged-consumer verification of standalone Bible Core releases.

## Impact

Release scripts, GitHub Actions and release documentation will change. Maintainers need permission to publish release refs and complete the existing Bible Core rights review. Consumers use a pinned Git release for Core. UI registry releases are out of scope.
