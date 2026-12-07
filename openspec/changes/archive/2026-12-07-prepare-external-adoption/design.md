## Context

The implementation for this change already exists, uncommitted, in the working tree on `main`. All eight root checks pass on it: `build`, `typecheck`, `lint`, `format:check`, `test`, `test:pack`, `test:git` and `registry:validate`. That is 206 core tests, 30 React and 22 Svelte, plus 6 release tests. This design records the decisions behind the code, so it can be verified, reviewed and submitted. The work should not be redone.

Constraints:

- **Compatibility:** consumers depend on the existing exports, the verse markup contract and UTF-16 offsets, so changes must be additive.
- **External repositories:** consumer applications must not be modified. Claims about Seed Bible come from upstream HelloAOLab source, not the local forks. Bible Atlas application internals are kept out of public docs.
- **Commands:** the workspace runs through `pnpm run <script>` from the root. `vp` is the formatter and linter, not a test runner.

## Goals / Non-Goals

**Goals:**

- Accept every chapter of real Free Use Bible translations and match the API's own plain text.
- Give adapters and consumers one documented, checkable passage contract.
- Let hosts style and orient components without forking them.
- Make the project licensable, testable in CI and documented for outside adopters.

**Non-Goals:**

- Navigation over a translation's own book list, or chapters that do not start at 1.
- Parsing references typed by people, such as "John 3:16".
- Publishing to npm or renaming the `@bible-atlas/` scope.
- Resolving the provenance of the KJV verse counts.
- Changing Bible Atlas, Seed Bible or bible-api.

## Decisions

**Translation details are a typed optional field.** `Passage.translation` sits beside the existing untyped `metadata.translation`, which is kept for compatibility. An optional field is non-breaking. Changing the type of `metadata` would have broken consumers.

**Validation returns issues instead of throwing.** `validatePassage` takes `unknown` and returns every issue with a path. Tests can assert an empty list, and hosts can check untrusted stored passages without try/catch. It is split into small per-node checks that share one state object, which keeps each function readable. A schema library was rejected because it would add a runtime dependency to a dependency-free package.

**Descriptive text stays in the verse.** Psalm titles in the API sit inside verse 1, so they are kept there as a `char` span with marker `d`, the USFM marker for a descriptive title. Moving them to a heading would break the verse text oracle and the offsets.

**The separator rule is copied from upstream.** A space is restored after a note only when non-whitespace text touches it on both sides and the next item is not a poem line. This matches `needsSeparator` in `helloao-tools/generation/simple.ts`, so the adapter agrees with the API's simple format by construction. A consequence is that stored offsets after such a marker shift by one. This is a bug fix, and it is noted in the API reference.

**Conformance uses an independent oracle.** Joining the adapter's own text and comparing it with itself proves nothing. The Free Use Bible fixtures are therefore paired with the API's simple-format response for the same chapter. Fixtures are real API responses, reformatted only by the formatter. Conversion runs inside each test, so one broken fixture fails only its own tests.

**The footnote hook is `data-footnote`, not `data-slot`.** The trigger is a shadcn popover primitive that sets its own `data-slot`, and overriding it would break the primitive's styles.

**Direction defaults from the passage.** An explicit host `dir` wins. Without either, no attribute is rendered, so existing markup is unchanged.

**Licensing is one file.** The code is MIT, in a single root `LICENSE` that is copied into the Bible Core package. A separate licensing guide was removed. The data terms live in the shipped provenance notice.

## Risks / Trade-offs

- **[Offset shift after footnotes]** Highlights stored against the old Free Use Bible text may move by one character. → Documented in the API reference.
- **[CI not yet run on GitHub]** The workflow was only checked locally. → The first pull request runs it. Fix any runner-specific failure there.
- **[Lint flake]** The linter's JS plugin once failed with "ESLint output (JSON parse failed)", then passed on reruns. → Rerun once before treating it as a real failure.
- **[Fixture rights]** BSB and Van Dyck are public domain according to API metadata only. → Recorded in the provenance notice as unconfirmed.
- **[Large uncommitted diff]** About 30 changed files land at once. → Commit in reviewable groups that follow the task sections.
