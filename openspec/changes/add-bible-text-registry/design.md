## Context

See proposal.md for motivation and specs/bible-text-registry/spec.md for requirements.

Current state:

- `packages/ui-svelte` exists but is untracked. It holds:
  - a SvelteKit 3 minimal app with Tailwind 4 and the `@shadcn-svelte/registry` add-on applied
  - a `components.json` matching bible-atlas (style nova, base colour stone, lucide)
  - the upstream `popover` and `skeleton` primitives in `src/lib/registry/ui/`
  - a `utils.ts` with `cn` and the shadcn helper types
  - exact-pinned dependencies, with `vite` set to `catalog:`
  - `$lib` paths declared in `tsconfig.json`
- `svelte-check` passes.
- `src/lib/registry/bible-text/` holds a draft from an interrupted run, about 90 lines and unverified: `bible-text.svelte`, `bible-inlines.svelte`, `bible-footnote.svelte`, `bible-text-skeleton.svelte`, `types.ts` and `index.ts`. Treat it as a starting point, not finished work.
- `registry.json` still contains the add-on's example items.
- bible-atlas behaviour to match is recorded in `ChapterText.svelte`, `VerseMarkupText.svelte`, `FootnoteMarker.svelte`, `ChapterSkeleton.svelte` and `src/lib/highlights/ranges.ts` in that repository. The selection code walks the text nodes in `span[id^='v']`, skipping `a[href^="#v"]`, and expects them to equal the verse text.
- bible-atlas imports through `#lib`, and its own popover has app-specific changes.
- The root `vite.config.ts` lints `.svelte` and `.ts` files with the `padding-line-between-statements` rule. `vp fmt` does not format `.svelte` files.
- The user prefers fixing lint findings (adding blank lines) over adding ignore patterns, including in the upstream primitives.

## Goals / Non-Goals

**Goals:**

- Make it possible to swap bible-atlas's chapter renderer for `BibleText` without changing its highlight, verse-panel or hash code, given an app wrapper that converts Atlas paragraphs into a `Passage`.
- Make the offset invariant something tests check, rather than an informal convention.

**Non-Goals:**

- Interlinear rendering, the verse toolbar, reader settings, verse previews, and the chapter-unavailable states.
- Converting Atlas markup. `fromAtlasChapter` stays in bible-atlas.
- Hosting or deploying the registry, or adding auth tokens.
- Changing bible-atlas.
- Git release tooling for the UI package.

## Decisions

1. **Copy-in registry, not an npm package.**
   - Apps own the copied source and can restyle it, which is how bible-atlas already uses shadcn.
   - Rejected alternative: a packaged Svelte library through `svelte-package`. It would need a second release pipeline, and apps couldn't edit the markup.

2. **Render `decoratePassage` output.**
   - The component decorates in a `$derived` from `passage` and `highlights`, then renders segments.
   - Each segment's `offset` from Bible Core goes on the span as `data-offset`, so DOM-to-offset mapping no longer has to re-scan earlier segments.
   - Rejected alternative: decorating per segment in the component. That repeats Bible Core logic and breaks verses that span segments.

3. **Generic highlight type `T extends BibleHighlight`** (`id`, `start`, `end`, optional `color` and `hasNote`).
   - Annotations are the host's own objects, so the `mark` snippet and `highlightLabel` receive app data without copying.
   - The default mark uses the first annotation for `data-hl-id`, `data-hl-color`, `tabindex` and `aria-details`, which matches today's ChapterText.
   - `data-hl-ids` adds every covering ID, so overlaps aren't lost.

4. **Recursive `BibleInlines` component shared by `BibleText` and single-verse display.**
   - It accepts plain `Inline[]` or `DecoratedInline<T>[]`, with words-of-Jesus state passed down as a prop.
   - Rejected alternative: snippets local to `bible-text.svelte`. They can't be reused for VerseMarkupText's replacement.

5. **Strict whitespace inside verse spans.**
   - Svelte keeps whitespace between tags, so markup inside spans and inline output is written without line breaks, as ChapterText does.
   - The verse separator `" "` sits outside the spans.
   - Tests check the invariant on rendered HTML. Format tooling won't reflow `.svelte`, so the layout stays as written.

6. **Footnote = popover with an icon-only trigger.**
   - The content is portaled (the upstream `popover-content` uses `PopoverPortal`), so note text never enters a verse span.
   - Primitives are imported through `$lib/registry/ui/popover/index.js`, which the registry build maps to the consumer's ui alias. In bible-atlas, that resolves to its customised popover.

7. **Global styles at zero specificity** (`:where(...)`) for `.wj`, `.verses-dimmed`, `.verse-target` and `.verse-target-single`.
   - App stylesheets, such as bible-atlas's `data-red-letter` and `data-links` rules, win without needing `!important`.
   - Rule order inside the component must put `.verse-target` after the dimming rule, because both have zero specificity.
   - The words-of-Jesus colour uses `--bible-words-of-jesus` with a fallback.

8. **Tests use SSR plus happy-dom.**
   - Render with `svelte/server`, then parse into a happy-dom `Window`. Assertions walk real text nodes, the same way `ranges.ts` does.
   - No browser runner is needed.
   - The package gets its own `test` script and Vitest config through `vite-plus`, using the SvelteKit plugin. This runs under the root `pnpm -r run test`.

9. **Registry build output.**
   - `registry:build` writes to `static/r/`, which is gitignored and rebuilt when the site is built or deployed. This keeps generated JSON out of review diffs.
   - Rejected alternative: committing `static/r/`, which serves without a build step but goes stale.

10. **Bible Core is not declared as an npm dependency of the item.**
    - It isn't on npm, so the CLI would fail to install it.
    - The item's `docs` field tells users to install it from its Git release first.

## Risks / Trade-offs

- [Whitespace inside spans shifts stored highlight offsets] → Tests on the offset invariant cover every block kind. The component keeps tight markup and includes a comment explaining why.
- [The shadcn-svelte registry is experimental and its alias rewriting may change] → Check the built JSON and a trial `shadcn-svelte add` into a temporary app. Pin `shadcn-svelte`.
- [bible-atlas uses `#lib`, but the CLI validates `$lib` against tsconfig paths] → Note in the item docs that consumers either map aliases to `#lib` or declare `$lib` paths. Changing bible-atlas is out of scope.
- [The draft files from the interrupted run hide defects] → Tasks treat them as a draft to review and finish against the spec, not as done.
- [The root build now runs `vite build` for the UI package and takes longer] → Accepted. The package must build to stay deployable.

## Migration Plan

This repository has nothing to migrate. Later, in bible-atlas:

1. Install Bible Core from its Git release.
2. Fix the `components.json` aliases.
3. Run `shadcn-svelte add <host>/r/bible-text.json`.
4. Write a wrapper that maps Atlas paragraphs into a `Passage` and passes `m.*` labels, `localizeHref`, highlights and `idPrefix`.
5. Swap it in for `ChapterText` behind the existing e2e suite: verse-bridges, verse-panel, reader-links, red-letter, rtl.

Rollback means switching back to the old component.

## Open Questions

- Where the registry will be hosted, for example Cloudflare Pages, and whether access needs a token. This doesn't affect the components or the build.
