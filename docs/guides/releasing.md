# Releasing

Bible Core is distributed as a standalone Git release, not through npm. A release is a directory generated from the workspace and committed at the root of a dedicated release repository or branch. This guide is for maintainers. Local commands never push or modify remotes.

## Before you start

Run the full verification sequence from the [development guide](./../development.md#commands-from-the-root).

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

Publish the contents of the generated tree at the root of a dedicated release repository or package release branch. Do not publish the enclosing directory or point consumers at the monorepo source root.

1. Record the source commit SHA, package version, check results, and the tree used.
2. Use a separate checkout. For a dedicated repository, commit the tree at its root. For a branch in the source repository, use a package release branch; create an orphan branch such as `release/bible-core` for the first release. On later releases, replace the tracked contents with the new tree, removing obsolete files. Leave source branches untouched.
3. Review the staged diff. The root manifest must be the generated release manifest, and the commit must include all built exports, declarations, README, API reference, and notice.
4. Commit with a release message. Create an annotated, package-specific tag such as `bible-core-v0.1.0` on that commit, and record its full SHA. Never move a tag that has been shared. A tag on a source commit is not a substitute.
5. Push the branch or repository and the tag through your normal hosting workflow, then run the hosted smoke test before announcing the release.

## Install a release

Consumers install with a pinned tag or SHA:

```sh
pnpm add 'git+https://github.com/OWNER/BIBLE-CORE-RELEASE.git#<tag-or-sha>'
```

For a release branch in the monorepo repository, use that repository's URL with the tag or SHA of the artifact commit. The package name and imports do not change. Consumers commit the updated `package.json` and `pnpm-lock.yaml` together.

## Hosted smoke test

`pnpm run test:git` installs from a local temporary repository. It does not verify a hosted release. After hosting a release, test its real HTTPS URL and pinned ref with the Node.js and pnpm versions from the [development guide](./../development.md#requirements). Use a fresh temporary directory outside all workspaces, a fresh pnpm store and cache, and an empty user npmrc. Make sure nothing rewrites the URL to a local checkout. For private hosting, supply credentials through your normal Git credential mechanism.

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
    'git+https://github.com/OWNER/BIBLE-CORE-RELEASE.git#<tag-or-sha>'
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
