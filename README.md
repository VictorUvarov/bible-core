# Bible Core workspace

This private pnpm workspace develops `@bible-atlas/bible-core`, an ESM package for Bible metadata, references, passage models, and source adapters. For installation and API examples, see the [Core README](./packages/bible-core/README.md) and [API reference](./packages/bible-core/docs/API.md).

## Workspace layout and prerequisites

- `packages/bible-core/`: Core source, fixtures, package scripts, and consumer documentation.
- `packages/*`: workspace membership; future packages go here.
- `scripts/`: standalone release generation and release tests.
- Root manifests and configuration: shared Vite+, TypeScript, Fallow, and pnpm tooling.
- `.dev/releases/`: default local release output; keep generated releases out of source commits.

Use Node.js 26 and pnpm **11.13.1** (`packageManager: pnpm@11.13.1`). The root and Core `engines.node` range is `^22.18.0 || ^24.11.0 || >=26.0.0`. Git and `tar` must be on PATH for release generation and Git consumer tests.

## Workspace commands

Run these from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm run format:check
pnpm run lint
pnpm test
pnpm run test:pack
pnpm run test:git
pnpm run fallow
```

Use `pnpm run format` to apply formatting. Build, typecheck, test, and archive checks run applicable package scripts. Formatting, lint, and Fallow use shared root configuration. `pnpm test` also runs release-generator tests (`pnpm run test:release`). `test:pack` verifies an independent archive consumer; `test:git` creates a temporary local Git release repository and installs its pinned commit into an isolated pnpm consumer. Both verify all six ESM entry points, strict NodeNext declarations, a representative fixture conversion, and the notice. Temporary Git repositories live in the OS temp directory and are cleaned up.

To run Core scripts only:

```sh
pnpm --filter @bible-atlas/bible-core run build
pnpm --filter @bible-atlas/bible-core run typecheck
pnpm --filter @bible-atlas/bible-core run test
pnpm --filter @bible-atlas/bible-core run test:pack
```

## Prepare a local release

Run the workspace checks above, then create a standalone tree:

```sh
pnpm run release:tree -- @bible-atlas/bible-core
# Or choose a new, nonexistent output directory:
pnpm run release:tree -- @bible-atlas/bible-core --out .dev/releases/bible-core-candidate
```

The default destination is `.dev/releases/bible-core`. Existing destinations are rejected; choose a new path for each candidate. The generator builds from clean output, packs Core, extracts the archive, and verifies the tree. `pnpm pack` also runs Core's source `prepare` build. The release root contains `package.json`, built `dist` JavaScript and declarations, `README.md`, `docs/API.md`, and `docs/NOTICE.md`. Its manifest retains the package name and exports but removes scripts and development dependencies, so Git consumers need no build. Keep this generated manifest when publishing the tree.

Only Core is supported today. Unknown packages and unresolved `workspace:` runtime, optional, or peer dependencies are rejected. Additional packages need explicit release support and dependency handling before distribution. The workspace root is private and is not the package artifact; this workflow does not publish to npm.

Before sharing any tree, archive, source, or hosted release, complete a rights review using [NOTICE.md](./packages/bible-core/docs/NOTICE.md). Review the verse-count provenance, attribution and applicable share-alike obligations, territorial KJV restrictions, and the unidentified sources of adapted USJ fixtures. Preserve the notice with the artifact. Generating a release or passing tests does not resolve distribution rights; the fixtures are excluded from the package archive and release tree.

## Publish a Git release as a maintainer

After rights review, publish the **contents** of the generated tree at the root of a dedicated release repository or a dedicated package release branch. Do not publish the enclosing directory or point consumers at the monorepo source root. The following describes maintainer work; local release commands never push or modify remotes.

1. Record the monorepo source SHA, package version, check results, and generated tree used for the candidate.
2. For a dedicated repository, use a separate checkout and commit the tree at its root. For a branch in the source repository, use a separate checkout of the package release branch; for its first release, create an orphan branch such as `release/bible-core`. Replace tracked package contents with the new tree on subsequent releases, including removing obsolete artifact files. Keep source branches untouched.
3. Review the staged diff: the root manifest must be Core's generated release manifest; include all built exports, declarations, README, API, and NOTICE. Commit the artifact with a release message.
4. Create an annotated, package-specific tag such as `bible-core-v0.1.0` on that artifact commit. Never move an already shared tag. Record its full SHA. A source commit tag is not a substitute for a tag on the standalone tree.
5. The maintainer publishes the release branch/repository and tag through their authorized hosting workflow, then runs the hosted smoke test below before announcing it. This documentation performs no publication.

Consumers install the hosted artifact using a placeholder URL like:

```sh
pnpm add 'git+https://github.com/OWNER/BIBLE-CORE-RELEASE.git#<tag-or-sha>'
```

For a release branch in the monorepo repository, use that repository's URL and the tag or SHA of the standalone artifact commit. Keep `@bible-atlas/bible-core` and its imports unchanged. Commit the consumer's updated `package.json` and `pnpm-lock.yaml`.

## Hosted GitHub smoke test

No hosted release is supplied by this change. Once a maintainer hosts one, test its actual HTTPS URL and pinned artifact ref with Node 26 and pnpm 11.13.1. Use a fresh OS temporary directory outside all workspaces, a fresh pnpm store/cache, and an empty user npmrc. Ensure the environment does not rewrite the hosted URL to a local checkout. For private hosting, provide credentials through the normal secure Git credential mechanism.

From the workspace root, replace the placeholders below. This uses the checked-in consumer assertions; it does not run the local Git test in place of a hosted install:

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

Require both install and assertions to exit 0. Inspect the consumer lockfile to confirm the expected hosted URL and resolved artifact SHA, with no `link:` or `workspace:` resolution. Open the installed README, API, and NOTICE and check their relative links. Record the URL, tag, resolved SHA, Node/pnpm versions, and results. Remove the temporary consumer after recording evidence. Do not report a hosted pass based on the local `test:git` result.

## Ownership transfer and migration

On transfer, give the new maintainer access to both the source workspace and the release repository/branch, tag history, rights-review records, and release procedure. Preserve existing artifact commits and tags. Update consumer URLs to the new owner and verify a pinned install at the new location; do not depend on hosting redirects. The manifest has no repository URL to rewrite. The package name, six export paths, and imports remain unchanged.

Consumers of the former root-package Git URL must switch from the source default branch/ref to a standalone release URL and artifact tag/SHA. Git dependencies resolve the repository root; adding a package subdirectory to the old URL does not replace the release procedure. Save the previous working dependency/ref and lockfile, install the new pinned release, run application checks, and commit the manifest and lockfile together. To roll back a consumer, restore both files at the prior working pre-monorepo ref and reinstall with `pnpm install --frozen-lockfile`. A maintainer rollback can continue serving that prior root-package ref or restore the prior root layout in source; never retag a shared release.
