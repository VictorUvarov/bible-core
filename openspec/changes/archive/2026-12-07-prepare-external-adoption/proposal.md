## Why

Bible Core is meant to be adopted by external readers, starting with Seed Bible and the Free Use Bible API. Running the Free Use Bible adapter over real API data showed it rejected 117 BSB Psalms and joined words separated by footnote markers ("onlySon"). The project also had no license, no CI, no documented passage guarantees, and no way to hold adapters to a common standard.

The implementation for this change already exists, uncommitted, in the working tree on `main`. This change records it as a reviewable plan, so it can be verified, reviewed, submitted and archived.

## What Changes

- **Passage model:** add an optional typed `Passage.translation` (`id`, `name`, `language`, `direction`). Add `validatePassage()` and `PassageIssue`, which check the documented guarantees.
- **Free Use Bible adapter:**
  - Accept `descriptive` formatted text and keep it as verse text in a `char` node with marker `d`.
  - Restore the space a footnote marker replaces, following the API's simple-format rule.
  - Fill `passage.translation`. `metadata.translation` is unchanged.
- **References:** add `parseVerseSelection()` and `formatVerseSelection()` for lists such as `1-3,5`.
- **Adapter conformance:** add a shared test suite run by every adapter. Add real public-domain Free Use Bible fixtures (BSB, Arabic Van Dyck), with the API's simple format as a text oracle.
- **Components (React and Svelte):**
  - Add `data-slot`, `data-level` and `data-marker` styling hooks, and `data-footnote` on the footnote trigger.
  - Default `dir` from `passage.translation.direction`.
- **Workspace:**
  - Add a GitHub Actions CI workflow.
  - License the code under MIT, ship `LICENSE` in the Bible Core package, and require it in release trees.
- **Documentation:**
  - Rewrite the root README.
  - Add guides for the passage model, adapters, customization and roadmap, plus a Seed Bible integration plan. Bible Atlas application internals are kept out of public docs. Licensing is covered by `LICENSE` and the provenance notice, not a separate guide.
  - Update the API reference, provenance notice, architecture, development guide, CONTRIBUTING and the UI READMEs.

No change is breaking. All additions are optional fields, new exports or new attributes.

## Capabilities

### New Capabilities

- `passage-model`: The `Passage` contract, its typed translation details and the `validatePassage` guarantee checker.
- `source-adapters`: Adapter behavior for the Free Use Bible format and the shared conformance suite every adapter must pass.
- `verse-selections`: Parsing and formatting comma-separated verse lists.

### Modified Capabilities

- `bible-text-registry`: Svelte components gain structural styling hooks and default text direction from the passage.
- `bible-text-registry-react`: React components gain the same hooks and direction default.
- `package-workspace`: CI, an MIT license shipped in releases, and developer documentation for adoption.

## Impact

- **Code:** `packages/bible-core/src/{passage,refs}.ts`, `src/adapters/freeUseBible.ts`, new `src/adapters/conformance.test.ts` and fixtures. Registry components in `packages/ui-react` and `packages/ui-svelte`. `scripts/release-tree.mjs`.
- **Public API:** new exports `validatePassage`, `PassageIssue`, `PassageTranslation`, `parseVerseSelection`, `formatVerseSelection`. The new optional field is `Passage.translation`.
- **Rendered output:**
  - Free Use Bible verse text gains spaces after some footnote markers. Stored highlight offsets from before the fix shift by one per restored space after a marker.
  - Component markup gains data attributes and may gain a `dir` attribute.
- **Packaging:** `LICENSE` is added to the package `files` and to release-tree verification. `license: "MIT"` is set in all package manifests.
- **Infrastructure:** new `.github/workflows/ci.yml`.
- **External repositories:** none changed. The Seed Bible integration plan is documentation only.
