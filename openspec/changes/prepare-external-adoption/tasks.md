## 0. Setup

Every task below is already implemented in the working tree. Verify each one, fix any gap, then check it off. Don't rewrite working code.

- [x] 0.1 Create branch `vu/prepare-external-adoption` from the current working tree, keeping all uncommitted changes, and verify `git status` still lists them

## 1. Passage model

- [x] 1.1 Confirm `PassageTranslation`, optional `Passage.translation`, `PassageIssue` and `validatePassage` are exported from the package root in `packages/bible-core/src/passage.ts`, and verify `pnpm run typecheck` passes
- [x] 1.2 Confirm `validatePassage` reports every case in the `passage-model` spec with the stated paths and never throws, and verify with the `validatePassage` tests in `packages/bible-core/src/adapters/conformance.test.ts`

## 2. Verse selections

- [x] 2.1 Confirm `parseVerseSelection` and `formatVerseSelection` in `packages/bible-core/src/refs.ts` match every `verse-selections` scenario, and verify with the verse selection tests in `refs.test.ts`

## 3. Free Use Bible adapter

- [x] 3.1 Confirm `descriptive` text becomes a `char` span with marker `d` wrapping any words-of-Jesus span, and that a non-boolean flag throws a located `SourceError`; verify with `freeUseBible.test.ts`
- [x] 3.2 Confirm the footnote separator follows the upstream `needsSeparator` rule, and verify with the separator `it.each` cases in `freeUseBible.test.ts`
- [x] 3.3 Confirm `passage.translation` is filled from the source translation while `metadata.translation` is unchanged, and verify with the translation tests in `freeUseBible.test.ts`

## 4. Adapter conformance

- [x] 4.1 Confirm the fixtures in `packages/bible-core/src/adapters/__fixtures__/free-use-bible/` (BSB John 3, Psalm 23, Luke 2 and Arabic Van Dyck Psalm 23, each with a `.simple.json` oracle) are listed with source and retrieval date in `packages/bible-core/docs/NOTICE.md`
- [x] 4.2 Confirm `conformance.test.ts` runs every check in the `source-adapters` spec for both the Free Use Bible and USJ adapters, with conversion inside each test, and verify `pnpm --filter @bible-atlas/bible-core run test` passes

## 5. Components

- [x] 5.1 Confirm the React `bible-text.tsx` and `bible-footnote.tsx` render the styling hooks and default `dir` from the passage, and verify with the "styling hooks" tests in `packages/ui-react/src/registry/bible-text/bible-text.test.tsx`
- [x] 5.2 Confirm the Svelte `bible-text.svelte` and `bible-footnote.svelte` render the same hooks and direction, and verify with the matching tests in `packages/ui-svelte/src/lib/registry/bible-text/bible-text.test.ts`
- [x] 5.3 Verify `pnpm run registry:validate` passes for both registries

## 6. Workspace and license

- [x] 6.1 Confirm `.github/workflows/ci.yml` runs on pushes to `main` and on pull requests, on Node 22, 24 and 26, with all eight checks after a frozen-lockfile install
- [x] 6.2 Confirm `LICENSE` (MIT) exists at the root and in `packages/bible-core`, every package manifest declares `"license": "MIT"`, the Bible Core `files` list includes `LICENSE`, and `scripts/release-tree.mjs` requires it; verify `pnpm run test:pack` and `pnpm run test:git` pass

## 7. Documentation

- [x] 7.1 Confirm `docs/passage-model.md`, `docs/adapters.md`, `docs/customization.md`, `docs/roadmap.md` and `docs/integrations/seed-bible.md` exist and are linked from `docs/README.md`, and that `docs/licensing.md` does not exist and nothing links to it (`grep -rn licensing.md --include='*.md' --exclude-dir=openspec .` finds nothing)
- [x] 7.2 Confirm the README, CONTRIBUTING and provenance notice state that MIT covers the code and not the bundled data
- [x] 7.3 Type check every TypeScript block that contains an import in `README.md`, `docs/**/*.md`, `packages/bible-core/README.md`, `packages/bible-core/docs/API.md` and `packages/ui-react/README.md`. Copy each block into a temporary `packages/ui-react/src/__doccheck__/` folder, mapping `@/components/bible-text*` to `../registry/bible-text/*`, run `pnpm exec tsc --noEmit -p tsconfig.json` in `packages/ui-react`, then delete the folder. Verify it exits 0
- [x] 7.4 Confirm the docs follow the house style: short sentences, active voice for instructions and passive voice for descriptions

- [x] 7.5 Confirm no shipped doc references Bible Atlas internals (file paths, component names, message keys, storage format, migration plan); `grep -rni atlas --exclude-dir=openspec` outside `@bible-atlas/` and the registry name finds only neutral mentions

## 8. Final verification

- [ ] 8.1 Run `pnpm run build`, `typecheck`, `lint`, `format:check`, `test`, `test:pack`, `test:git` and `registry:validate` from the root, and verify all exit 0. Rerun lint once if it fails with "JSON parse failed"
- [ ] 8.2 Verify no files under `~/dev/web/bible-atlas`, `~/dev/web/seed-bible` or `~/dev/web/bible-api` were changed by this work
- [ ] 8.3 Open the pull request and verify the CI workflow passes on GitHub for both Node versions
