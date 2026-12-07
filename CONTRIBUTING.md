# Contributing

Thanks for helping with Bible Core. This guide covers how to set up, change, verify, and submit a contribution.

Requirements are marked **Required** when a script or configuration in this repository enforces them. Everything marked **Recommended** is a suggestion. The repository does not define a mandatory review process, so none is described here.

## Getting started

Prerequisites are Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and pnpm `11.13.1`. The browser test also needs Chromium; install it once with `pnpm exec playwright install chromium`. See [Requirements](./docs/development.md#requirements) for the full list.

```sh
git clone https://github.com/<your-username>/bible-core.git
cd bible-core
pnpm install
pnpm test
```

Fork the repository on GitHub first and clone your fork. If `pnpm test` passes, your environment works. The [development guide](./docs/development.md) lists every command.

## Understanding the codebase

Three packages are included in the workspace:

- [`packages/bible-core`](./packages/bible-core): `@bible-atlas/bible-core`.
- [`packages/ui-svelte`](./packages/ui-svelte): a private SvelteKit app with a shadcn-svelte registry.
- [`packages/ui-react`](./packages/ui-react): a private Vite + React app for the root shadcn registry.

Bible Core is linked from both UI packages via `workspace:*`. Bible Core has no runtime dependencies. Its source is in `packages/bible-core/src`, with tests next to the code and adapter fixtures in `src/adapters/__fixtures__`.

| To learn about               | Read                                                           |
| ---------------------------- | -------------------------------------------------------------- |
| Module layout and data model | [Architecture](./docs/architecture.md)                         |
| Public API                   | [API reference](./packages/bible-core/docs/API.md)             |
| Commands and tooling         | [Development guide](./docs/development.md)                     |
| Releases                     | [Releasing](./docs/guides/releasing.md)                        |
| Data sources and rights      | [Data provenance notice](./packages/bible-core/docs/NOTICE.md) |

## Making changes

### Conventions

**Required:**

- `.svelte` files are included in formatting. Run `pnpm run format`. `.editorconfig` sets UTF-8, LF line endings, two-space indentation and a final newline; `fmt.printWidth` in `vite.config.ts` sets the 100-character line width and must match `.editorconfig` `max_line_length`. `pnpm run format:check` must pass.
- In `packages/ui-svelte` markup, keep element children tight; block boundaries may break lines. Whitespace inside verse spans becomes verse text and shifts UTF-16 offsets.
- In `packages/ui-react`, keep the verse-span separator as an explicit `{" "}` outside the spans; JSX must not add text inside verse spans.
- Lint warnings fail the build (`pnpm run lint` uses `--deny-warnings`).
- Blank-line spacing between statements is enforced by `@stylistic/padding-line-between-statements`, loaded as an oxlint JS plugin in `vite.config.ts`. `pnpm exec vp lint --fix` inserts missing blank lines (oxfmt does not).
- Check types under `strict` mode with `pnpm run typecheck`.
- The package is ESM. Use explicit `.ts` extensions for relative imports in core `src`. Extensions are rewritten in emitted JavaScript and declarations.

**Recommended:**

- Use the Oxc editor extension, or run `pnpm run format`, in preference to editor Prettier for formatting.
- Follow the style of the surrounding code, including naming, discriminated unions with a `kind` field, and `SourceError` for adapter input problems.
- Keep functions small and pure. The package fetches nothing and renders nothing.
- Prefer commit messages in the style of the existing history, such as `docs: clarify release guidance` or `refactor: streamline release packaging`.

### Public API and type compatibility

The `exports` map in `packages/bible-core/package.json` defines the public API. Treat exported names, signatures, types, runtime behavior, and subpaths as a contract.

- **Required:** if you add or remove an `exports` entry, update the entry list in `packages/bible-core/scripts/consumer-checks.mjs`. `pnpm run test:pack` fails when its list and the manifest disagree.
- **Recommended:** avoid breaking changes. When one is needed, say so in the pull request and update the API reference.

### Dependencies

**Recommended:** the package has no runtime dependencies, so discuss any addition in your pull request. Commit `pnpm-lock.yaml` with every manifest change. A `workspace:` runtime, optional, or peer dependency makes release generation fail until the release tooling supports it.

### Tests

**Recommended:** add or update tests for any behavior change or bug fix, in a `*.test.ts` file beside the code it covers. Cover new adapter behavior with a fixture or inline input. Check `SourceError` details in error tests. Add every new adapter to the conformance suite. See [Adapter development](./docs/adapters.md#conformance-tests). Do not add real scripture text whose license you have not verified. The USJ fixtures are not identified Bible editions; the Free Use Bible fixtures are reported as public domain by the API. Both are described in the [notice](./packages/bible-core/docs/NOTICE.md).

### Documentation

**Recommended:** update documentation in the same pull request as the change.

- Public API changes go in [`packages/bible-core/docs/API.md`](./packages/bible-core/docs/API.md), and in the package README if usage changes.
- Tooling or workflow changes go in the [development guide](./docs/development.md) or [Releasing](./docs/guides/releasing.md).
- Keep one authoritative location for each topic and link to it from elsewhere.

**Required:** do not remove or weaken the provenance notice. If a change affects data sources, update [NOTICE.md](./packages/bible-core/docs/NOTICE.md).

## Testing and verification

Run the checks that apply to your change. **Required** for a change to be considered passing is that these succeed:

```sh
pnpm run build
pnpm run typecheck
pnpm run format:check
pnpm run lint
pnpm test
```

`pnpm run test:browser` checks registry words-of-Jesus colors in real Chromium and real footnote popovers in both demo apps for pointer, Enter/Space, Escape, focus return, and portal placement, while verse text and offsets remain unchanged. `pnpm test` includes this test.

For changes to exports, build output, packaging, or release scripts, also run:

```sh
pnpm run test:pack
pnpm run test:git
```

**Recommended:** run `pnpm run fallow` as well, and run the package's tests alone while iterating:

```sh
pnpm --filter @bible-atlas/bible-core run test
```

Bible Core is used by both UI packages. Run the root `build`, `typecheck`, and `test` commands to check all packages. See the [development guide](./docs/development.md) for per-package commands. The same checks are run in CI on every pull request. Run them locally first.

## Pull requests

Open a pull request against `main` from a branch on your fork. The repository does not require a specific branch name. A good pull request includes:

- **Problem and solution.** What was wrong or missing, and how the change addresses it.
- **Scope.** One logical change. Separate unrelated cleanups.
- **Tests performed.** The commands you ran and their results, including anything you could not run.
- **Documentation.** Which docs you updated, or why none were needed.
- **Breaking changes.** Any change to exports, types, or behavior that existing consumers would notice, with migration notes.

Do not commit generated output (`dist`, `.dev/releases`, `*.tgz`), which is gitignored.

## Data and licensing

Code is licensed under the [MIT License](./LICENSE). Submit code contributions under the same license. Bundled data, including KJV verse counts, is not covered by MIT. Its distribution rights remain unresolved. Read the [notice](./packages/bible-core/docs/NOTICE.md) before contributing data or fixtures. If you are unsure whether material can be included, ask in the pull request or open an issue first.
