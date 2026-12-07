# Contributing

Thanks for helping with Bible Core. This guide covers how to set up, change, verify, and submit a contribution.

Requirements are marked **Required** when a script or configuration in this repository enforces them. Everything marked **Recommended** is a suggestion. The repository does not define a mandatory review process, so none is described here.

## Getting started

Prerequisites are Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and pnpm `11.13.1`. See [Requirements](./docs/development.md#requirements) for the full list.

```sh
git clone https://github.com/<your-username>/bible-core.git
cd bible-core
vp install
vp test
```

Fork the repository on GitHub first and clone your fork. If `pnpm test` passes, your environment works. The [development guide](./docs/development.md) lists every command.

## Understanding the codebase

The workspace has three packages: [`packages/bible-core`](./packages/bible-core) (`@bible-atlas/bible-core`), [`packages/ui-svelte`](./packages/ui-svelte) (`@bible-atlas/ui-svelte`), a private SvelteKit app that builds a shadcn-svelte registry, and [`packages/ui-react`](./packages/ui-react) (`@bible-atlas/ui-react`), a private Vite + React app whose source backs the root `registry.json` shadcn registry. Both UI packages depend on Bible Core via `workspace:*`. Bible Core has no runtime dependencies. Its source is in `packages/bible-core/src`, with tests next to the code and adapter fixtures in `src/adapters/__fixtures__`.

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

- Formatting uses `vp fmt`, including `.svelte` files. `.editorconfig` sets UTF-8, LF line endings, two-space indentation and a final newline; `fmt.printWidth` in `vite.config.ts` sets the 100-character line width and must match `.editorconfig` `max_line_length`. `pnpm run format:check` must pass.
- In `packages/ui-svelte` markup, keep element children tight; block boundaries may break lines. Whitespace inside verse spans becomes verse text and shifts UTF-16 offsets.
- In `packages/ui-react`, keep the verse-span separator as an explicit `{" "}` outside the spans; JSX must not add text inside verse spans.
- Lint warnings fail the build (`pnpm run lint` uses `--deny-warnings`).
- Blank-line spacing between statements is enforced by `@stylistic/padding-line-between-statements`, loaded as an oxlint JS plugin in `vite.config.ts`. `pnpm exec vp lint --fix` inserts missing blank lines (oxfmt does not).
- Code type checks under `strict` mode with `pnpm run typecheck`.
- The package is ESM. Relative imports in `src` use explicit `.ts` extensions, which the build rewrites for emitted JavaScript and declarations.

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

**Recommended:** add or update tests for any behavior change or bug fix, in a `*.test.ts` file beside the code it covers. New adapter behavior should have a fixture or inline input that exercises it, and error paths should check `SourceError` details. Add every new adapter to the conformance suite. See [Adapter development](./docs/adapters.md#conformance-tests). Do not add real scripture text whose license you have not verified. The USJ fixtures are not identified Bible editions; the Free Use Bible fixtures are public-domain API responses. Both are described in the [notice](./packages/bible-core/docs/NOTICE.md).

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

For changes to exports, build output, packaging, or release scripts, also run:

```sh
pnpm run test:pack
pnpm run test:git
```

**Recommended:** run `pnpm run fallow` as well, and run the package's tests alone while iterating:

```sh
pnpm --filter @bible-atlas/bible-core run test
```

The UI package depends on Bible Core, so the root `build`, `typecheck`, and `test` commands, which cover every package, must pass. See the [development guide](./docs/development.md) for per-package commands. CI runs the same checks on every pull request. Run them locally first, so CI confirms rather than discovers a failure.

## Pull requests

Open a pull request against `main` from a branch on your fork. The repository does not require a specific branch name. A good pull request includes:

- **Problem and solution.** What was wrong or missing, and how the change addresses it.
- **Scope.** One logical change. Separate unrelated cleanups.
- **Tests performed.** The commands you ran and their results, including anything you could not run.
- **Documentation.** Which docs you updated, or why none were needed.
- **Breaking changes.** Any change to exports, types, or behavior that existing consumers would notice, with migration notes.

Do not commit generated output (`dist`, `.dev/releases`, `*.tgz`), which is gitignored.

## Data and licensing

Code is licensed under the [MIT License](./LICENSE). By contributing, you agree that your contribution is licensed under it. Source data has unresolved distribution rights. Read the [notice](./packages/bible-core/docs/NOTICE.md) before contributing data or fixtures. If you are unsure whether material can be included, ask in the pull request or open an issue first.
