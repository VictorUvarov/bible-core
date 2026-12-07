# Development guide

This guide covers working in the Bible Core workspace. For the structure of the code, see [Architecture](./architecture.md). For how to submit a change, see [Contributing](../CONTRIBUTING.md).

## Requirements

| Tool    | Version                                | Source                                           |
| ------- | -------------------------------------- | ------------------------------------------------ |
| Node.js | `^22.18.0 \|\| ^24.11.0 \|\| >=26.0.0` | `engines` in the root and package `package.json` |
| pnpm    | `11.13.1`                              | `packageManager` in the root `package.json`      |
| Git     | Any recent version                     | Needed for release generation and `test:git`     |
| `tar`   | Any recent version                     | Needed for release generation                    |

The pinned pnpm version is selected automatically by Corepack.

The browser test needs Chromium. Install it once with `pnpm exec playwright install chromium`.

## Setup

```sh
git clone https://github.com/VictorUvarov/bible-core.git
cd bible-core
pnpm install
```

Use `pnpm install --frozen-lockfile` to install exactly what `pnpm-lock.yaml` records.

## Workspace structure

`pnpm-workspace.yaml` includes every directory under `packages/`. Shared configuration lives at the root:

| File                  | Purpose                                                                        |
| --------------------- | ------------------------------------------------------------------------------ |
| `package.json`        | Root scripts and shared dev dependencies (`typescript`, `vite-plus`, `fallow`) |
| `pnpm-workspace.yaml` | Workspace members and the `vite` catalog entry and override                    |
| `tsconfig.json`       | Strict compiler options, type checking `packages/*/src` excluding tests        |
| `vite.config.ts`      | Test configuration: `**/src/**/*.test.ts`, Node environment                    |
| `.editorconfig`       | UTF-8, LF line endings, two-space indentation, final newline                   |
| `.fallowrc.jsonc`     | Fallow configuration, with `packages/*/scripts/**` as entry points             |

## Commands from the root

Packages are checked across the workspace by root scripts.

| Command                          | What it does                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run build`                 | Runs `build` in every package                                                                                                           |
| `pnpm run typecheck`             | Runs `typecheck` in every package                                                                                                       |
| `pnpm test`                      | Runs `test` in every package, then the release generator tests (`pnpm run test:release`) and the browser test (`pnpm run test:browser`) |
| `pnpm run test:registry-install` | Installs both Svelte registry items into an existing-app fixture, preserves customized primitives and type-checks the consumer          |
| `pnpm run test:browser`          | Checks registry words-of-Jesus colors in real Chromium                                                                                  |
| `pnpm run test:pack`             | Builds and packs Bible Core only, then checks imports and declarations in a temporary consumer                                          |
| `pnpm run test:git`              | Generates a release tree, commits it to a temporary Git repository, and installs it pinned by SHA in a temporary consumer               |
| `pnpm run format`                | Applies formatting with `vp fmt`                                                                                                        |
| `pnpm run format:check`          | Checks formatting without changing files                                                                                                |
| `pnpm run lint`                  | Runs `vp lint --deny-warnings`                                                                                                          |
| `pnpm run fallow`                | Runs Fallow static analysis                                                                                                             |
| `pnpm run registry:validate`     | Checks both registry schemas and source paths with the pinned shadcn CLI                                                                |
| `pnpm run release:tree`          | Generates a standalone release tree. See [Releasing](./guides/releasing.md)                                                             |

The full verification sequence is:

```sh
pnpm run build
pnpm run typecheck
pnpm run format:check
pnpm run lint
pnpm test
pnpm run test:pack
pnpm run test:git
pnpm run registry:validate
```

`pnpm run test:registry-install` is separate from `pnpm test`. It needs network access to fetch upstream shadcn-svelte registry metadata and install consumer dependencies, so its duration depends on the network and package cache. It uses the workspace's pinned CLI 1.8.2 and exact direct dependency versions in a temporary consumer outside the workspace. The fixture's own `pnpm-lock.yaml` locks its dependencies. A frozen install is followed by an offline install of the freshly packed Core archive. No dev or preview app server is started. A temporary HTTP transport serves only the two built registry JSON items and is closed after the check. See [Svelte existing-app installation](../packages/ui-svelte/README.md#alias-configuration-for-lib-projects) for the fixture, alias setup and overwrite behavior.
Run it after changing Svelte registry items, their dependencies, or the existing-app install docs.

Fallow (`pnpm run fallow`) is separate. At the time of writing it exits non-zero with health findings in `packages/bible-core/src/adapters/usj.ts` and others, so it is advisory and not part of this sequence.

## Commands for one package

Use `--filter` with the package name, or run the script from the package directory.

```sh
pnpm --filter @bible-atlas/bible-core run build
pnpm --filter @bible-atlas/bible-core run typecheck
pnpm --filter @bible-atlas/bible-core run test
pnpm --filter @bible-atlas/bible-core run test:pack
```

`@bible-atlas/bible-core` defines these scripts:

| Script      | Command                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| `build`     | Removes `dist`, compiles with `tsc -p tsconfig.build.json`, then rewrites declaration import extensions |
| `prepare`   | Runs `build`; `pnpm pack` triggers it                                                                   |
| `typecheck` | `tsc --noEmit -p tsconfig.json`                                                                         |
| `test`      | `vp test --run --config ../../vite.config.ts`                                                           |
| `test:pack` | Packed-archive consumer check (`scripts/test-packed.mjs`)                                               |

To run a single test file or filter by name, pass arguments through to Vite+:

```sh
pnpm --filter @bible-atlas/bible-core run test -- src/refs.test.ts
```

The private [UI Svelte package](../packages/ui-svelte/README.md) provides these commands:

```sh
pnpm --filter @bible-atlas/ui-svelte run dev
pnpm --filter @bible-atlas/ui-svelte run build
pnpm --filter @bible-atlas/ui-svelte run preview
pnpm --filter @bible-atlas/ui-svelte run registry:build
pnpm --filter @bible-atlas/ui-svelte run typecheck
pnpm --filter @bible-atlas/ui-svelte run test
```

`dev`, `build` and `preview` use Vite+. `registry:build` uses the pinned shadcn-svelte CLI and emits gitignored `static/r/*.json`; run it separately before serving the registry. `typecheck` runs SvelteKit sync and svelte-check with warnings denied. UI tests use SSR plus happy-dom. Root build, typecheck and test scripts include all three packages. Neither UI app defines a `test:pack` script, so root pack verification continues to cover only Bible Core.

The private [UI React package](../packages/ui-react/README.md) provides:

```sh
pnpm --filter @bible-atlas/ui-react run dev
pnpm --filter @bible-atlas/ui-react run build
pnpm --filter @bible-atlas/ui-react run preview
pnpm --filter @bible-atlas/ui-react run typecheck
pnpm --filter @bible-atlas/ui-react run test
pnpm run registry:validate
```

React `dev`, `build` and `preview` use Vite+ with the React and Tailwind plugins; builds write gitignored `packages/ui-react/dist`. Type checking uses the package's strict JSX config, and tests include `*.test.tsx` with React SSR and happy-dom client/hydration checks. Both registries are checked by `registry:validate` with shadcn 4.24.1. Each registry root is supplied through `--cwd`. Schemas and referenced source paths are checked. The root `registry.json` is read directly for GitHub source installs. Temporary `shadcn build` output is needed only for a local trial. See the package README for that command and the verified custom-alias install. GitHub-source verification requires a pushed ref and remains a separate check.

## Building

`pnpm run build` writes compiled JavaScript and `.d.ts` files to `packages/bible-core/dist`. The directory is gitignored. Tests run against `src`, so they do not need a build. Consumer checks (`test:pack`, `test:git`) build or pack the package themselves.

## Tests

Tests are colocated with the code as `*.test.ts` files and run with Vite+ in a Node environment. Adapter fixtures are in `packages/bible-core/src/adapters/__fixtures__`. Every adapter also runs the shared conformance suite in `src/adapters/conformance.test.ts`. See [Adapter development](./adapters.md#conformance-tests). `pnpm test` includes `pnpm run test:browser` and runs `scripts/release-tree.test.mjs` with `node --test`.

## Type checking, linting, and formatting

- Type checking uses `tsc` with `strict`, `noUncheckedSideEffectImports`, and `types: []` (no ambient Node types). Test files are excluded from type checking.
- Linting uses `vp lint` and fails on warnings.
- Formatting uses `vp fmt` for TS/JS/JSON/CSS/Markdown and `.svelte` files. The `fmt` setting in `vite.config.ts` sets the 100-column width, kept equal to `.editorconfig` `max_line_length`. Run `pnpm run format` before committing, and `pnpm run format:check` to verify.
- Fallow reports unused code and similar issues across the workspace.

## Working with dependencies

Add a dependency to one package:

```sh
pnpm --filter @bible-atlas/bible-core add <name>
pnpm --filter @bible-atlas/bible-core add -D <name>
```

Add a shared development tool at the root:

```sh
pnpm add -D -w <name>
```

Commit `pnpm-lock.yaml` with the manifest change. To depend on another workspace package, use the `workspace:` protocol. Release generation rejects `workspace:` references in `dependencies`, `peerDependencies`, and `optionalDependencies`, so a package that uses them needs release support before it can be distributed. The package currently has no runtime dependencies, and adding one is a significant change to review carefully.

## Adding a package

1. Create `packages/<name>/` with a `package.json`. Use `@bible-atlas/bible-core/package.json` as a model for `type`, `exports`, `engines`, and `files`.
2. Add `build`, `typecheck`, and `test` scripts if the package needs them. Root scripts run `pnpm -r run <script>` and skip packages without that script.
3. Add a `tsconfig.json` that extends `../../tsconfig.json` and a `tsconfig.build.json` if the package emits output.
4. Put source and `*.test.ts` files under `src/`. The root `tsconfig.json` and `vite.config.ts` already match `packages/*/src`.
5. Run `pnpm install`, then the verification sequence above.
6. Document the package with its own README and link it from the [documentation index](./README.md) and the root README.

`pnpm run release:tree` supports only `@bible-atlas/bible-core` and rejects other names. Distributing a new package needs explicit release support in `scripts/release-tree.mjs`.

## CI and releases

The [CI workflow](../.github/workflows/ci.yml) is run on every pull request and push to `main`. The full verification sequence is run on Node.js 22, 24 and 26. Fallow is excluded as an advisory check.

Run the sequence locally before opening a pull request. Local verification is still required.

Releases are standalone Git artifacts prepared by a maintainer. See [Releasing](./guides/releasing.md).
