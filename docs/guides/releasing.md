# Releasing

Bible Core is distributed as a standalone Git release, not through npm. An automated release commits a generated package tree at the root of `release/bible-core` and creates an annotated `bible-core-v<version>` tag on that artifact commit. This guide is for maintainers. Local generation commands never push or modify remotes.

## Before you start

Choose a reviewed source commit on `main`, and set the version in `packages/bible-core/package.json` before merging it. Use a valid semantic version; the workflow derives `bible-core-v<version>` from it and rejects an existing tag. Versions follow semantic versioning: major versions may break compatibility, minor versions add compatible functionality, and patch versions make compatible fixes. While the major version is zero, compatibility may change between minor versions; inspect release changes and test upgrades. Prerelease versions such as `0.2.0-rc.1` are explicit opt-ins.

Run the full verification sequence from the [development guide](./../development.md#commands-from-the-root). The release workflow also requires the checks to pass for the selected source commit.

Then complete a rights review using the [data provenance notice](../../packages/bible-core/docs/NOTICE.md). Review the verse-count provenance, the attribution and share-alike obligations that may apply, territorial KJV restrictions, and the unidentified sources of the adapted USJ fixtures. Generating a release or passing tests does not resolve distribution rights. The fixtures are excluded from the package archive and release tree. Preserve the notice with every artifact.

## Generate a release tree

```sh
pnpm run release:tree -- @bible-atlas/bible-core
# Or choose a new, nonexistent output directory:
pnpm run release:tree -- @bible-atlas/bible-core --out .dev/releases/bible-core-candidate
```

The default destination is `.dev/releases/bible-core`, which is gitignored. Existing destinations are rejected, so choose a new path for each candidate.

The generator:

1. Packs the package with `pnpm pack`, which runs the package's `prepare` script to clean and rebuild `dist`.
2. Extracts the archive.
3. Rewrites `package.json` without `scripts` and `devDependencies`, keeping the name and exports.
4. Verifies that every export target exists and that `README.md`, `docs/API.md`, and `docs/NOTICE.md` are present and non-empty.

The tree contains `package.json`, built `dist`, `README.md`, `docs/API.md`, and `docs/NOTICE.md`. Keep the generated manifest when publishing the tree, so Git consumers need no build.

Only `@bible-atlas/bible-core` is supported. Unknown packages and `workspace:` runtime, optional, or peer dependencies are rejected.

## Publish a Git release

The **Release Bible Core** GitHub Actions workflow is manually dispatched from the source repository. Maintainers need permission to run it and to create `release/bible-core` and `bible-core-v*` refs; repository branch and tag rules must allow its publishing credentials and atomic pushes. The workflow uses a full history to confirm that the selected source commit is on `main`.

1. Complete and record the rights review above. Do not treat an automated check as a substitute.
2. In GitHub Actions, select **Release Bible Core**, run it with `source_sha` set to the full reviewed source SHA, and set `rights_reviewed` to true only after completing the review.
3. The workflow checks the version and existing tags, runs the required checks and a local tagged Git consumer test, and generates the standalone artifact. It publishes the artifact branch and annotated tag in one atomic push; a collision or failed pre-publication check leaves both unchanged.
4. Inspect the workflow result and summary for the version, source SHA, artifact SHA, and verification results. The source SHA and artifact SHA differ: install the tag pointing to the artifact, never the source commit. The hosted smoke test must pass before the release is treated as verified or announced.

The workflow checks out the selected source separately from its current release tooling. It packs and tests the selected source's own files and notice, even when that commit predates the automation. Historical commits must still pass the required checks and contain the required release documents; the workflow does not invent missing licenses or notices. For a private repository, hosted verification uses the workflow's GitHub token through Git's credential prompt, not in the dependency URL.

If the hosted test fails, the published tag and branch remain in place but the release is unverified. Investigate the failure and record the outcome. Never move or reuse a published tag: publish a corrected new version and update consumers to that tag. If publication fails before refs are updated, resolve the cause and retry the same version only after confirming the tag does not exist. If workflow automation is unavailable, disable it and use the manual procedure below for a new version.

For manual recovery, complete the same checks and rights review, then generate a release tree. In a separate checkout of `release/bible-core`, replace its tracked contents with the tree, removing obsolete files, and review the result. Commit the artifact with the source SHA and version in the message, and create an annotated `bible-core-v<version>` tag on that commit. Atomically push the branch and new tag with a lease on the previously fetched branch tip. Record both SHAs, run the hosted smoke test, and announce the release only after it passes. Do not publish the enclosing directory or point consumers at the monorepo source root.

## Install a release

Consumers install with a pinned tag or SHA:

```sh
pnpm add 'git+https://github.com/VictorUvarov/bible-core.git#bible-core-v<version>'
```

Replace `<version>` with a published, verified version or use its full artifact SHA. The package name and imports do not change. To update, select a compatible new release, change the pinned ref, run the application's checks, and commit `package.json` and `pnpm-lock.yaml` together. To roll back, restore both files from the previous working ref and run `pnpm install --frozen-lockfile`.

## Hosted smoke test

`pnpm run test:git` installs from a local temporary repository. It does not verify a hosted release. The release workflow tests the hosted tag after publication in an isolated consumer and checks the resolved artifact SHA. To repeat this check manually, use the Node.js and pnpm versions from the [development guide](./../development.md#requirements), a fresh temporary directory outside all workspaces, a fresh pnpm store and cache, and an empty user npmrc. Make sure nothing rewrites the URL to a local checkout. For private hosting, supply credentials through your normal Git credential mechanism.

From the workspace root, replace the placeholders:

```sh
workspace_root="$PWD"
smoke_dir="$(mktemp -d)"
(
  cd "$smoke_dir"
  printf '{"private":true,"type":"module"}\n' > package.json
  printf 'packages: []\n' > pnpm-workspace.yaml
  printf 'update-notifier=false\n' > npmrc
  npm_config_userconfig="$smoke_dir/npmrc" pnpm add \
    --store-dir "$smoke_dir/store" --cache-dir "$smoke_dir/cache" \
    'git+https://github.com/VictorUvarov/bible-core.git#bible-core-v<version>'
) && node --input-type=module - "$workspace_root" "$smoke_dir" <<'JS'
import { pathToFileURL } from "node:url";
const [workspace, consumer] = process.argv.slice(2);
const { verifyConsumer } = await import(pathToFileURL(`${workspace}/packages/bible-core/scripts/consumer-checks.mjs`));
const { verifyReleaseTree } = await import(pathToFileURL(`${workspace}/scripts/release-tree.mjs`));
verifyReleaseTree(`${consumer}/node_modules/@bible-atlas/bible-core`);
verifyConsumer(consumer);
console.log("Hosted Git consumer passed");
JS
```

Require both the install and the assertions to exit 0. Then:

- Inspect the consumer lockfile for the expected URL and resolved SHA, with no `link:` or `workspace:` entries.
- Open the installed README, API reference, and notice and check their relative links.
- Record the URL, tag, resolved SHA, Node.js and pnpm versions, and results, then remove the temporary directory.

## Ownership transfer

Give the new maintainer access to the source workspace, the release repository or branch, tag history, rights-review records, and this procedure. Preserve existing artifact commits and tags. Consumers update their URLs to the new owner and verify a pinned install at the new location. Do not rely on hosting redirects. The manifest has no repository URL to rewrite, and the package name and export paths stay the same.

## Migrating from the old root Git dependency

Before the workspace conversion, consumers installed Core from the repository root. Git dependencies resolve the repository root, so adding a subdirectory to the old URL does not work. To migrate a consumer:

1. Save the previous dependency, ref, and lockfile.
2. Install a pinned standalone release URL.
3. Run the application's checks.
4. Commit `package.json` and `pnpm-lock.yaml` together.

To roll back a consumer, restore both files at the prior working ref and run `pnpm install --frozen-lockfile`. A maintainer rollback can keep serving the previous root-package ref or restore the prior root layout in source. Never retag a shared release.
