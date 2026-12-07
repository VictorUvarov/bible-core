## Context

See proposal.md for motivation and specs/bible-text-registry-react/spec.md for requirements.

Current state:

- `packages/ui-svelte` is the reference implementation:
  - `bible-text.svelte` decorates the passage once with `decoratePassage` and renders the blocks.
  - `bible-inlines.svelte` is a recursive renderer for text, `em`, `char`, `wj`, `break`, `note` and `link`.
  - `bible-footnote.svelte` puts an icon trigger in a portaled popover.
  - `bible-text-skeleton.svelte` renders fixed widths.
  - `types.ts` holds the shared types.
  - SSR tests use `svelte/server` and happy-dom, with an invented `fromUsj` fixture.
  - The demo passage is in `src/lib/demo/passage.ts`.
- The Svelte components set host overrides through snippets (`heading`, `mark`, `note`, `link`) and global `:where()` styles in component `<style>` blocks.
- Root tooling is `vite-plus`:
  - `vp fmt` formats with Oxfmt, including `.tsx`, at print width 100, and ignores `dist` and `.svelte-kit`.
  - `vp lint` runs Oxlint with the `@stylistic` `padding-line-between-statements` rule.
  - The root `vite.config.ts` has a test include of `**/src/**/*.test.ts`.
- Root `build`, `typecheck` and `test` run `pnpm -r`, so a package with these scripts joins them automatically. The `vite` catalog entry and override point at `@voidzero-dev/vite-plus-core`.
- `components.json` for ui-svelte uses style `nova`, base colour `stone` and icon library `lucide`.
- Dependencies are pinned exactly, with no `^` or `~`. `vite` uses `catalog:`.

## Goals / Non-Goals

**Goals:**

- Match the Svelte DOM exactly: same elements, attributes, classes and text nodes. Highlight offsets and selection code are then portable between the two frameworks.
- Work in a React Server Components host (for example Next.js App Router) without the host adding `"use client"` to the passage.

**Non-Goals:**

- A shared, framework-neutral renderer or a code generator for both frameworks.
- An automated cross-framework DOM parity test. See decision 9.
- A Next.js demo, a hosted registry server, publishing to npm, or Git release tooling for the UI package.
- Changes to `packages/ui-svelte` or Bible Core.

## Decisions

1. **New package `packages/ui-react`, a Vite + React SPA demo.**
   - It mirrors ui-svelte: a private demo app whose source is also the registry source.
   - Vite fits the existing `vite-plus` toolchain (`vp dev`, `vp build`, `vp test`). It uses `@vitejs/plugin-react` and `@tailwindcss/vite`.
   - Rejected alternative: Next.js. It would add a second build system and a framework the rest of the workspace doesn't use. RSC compatibility is checked by tests instead (decision 5).
   - The alias is `@/*` → `src/*` in tsconfig `paths` and the Vite `resolve.alias`, which is the shadcn React default.

2. **shadcn React CLI, upstream primitives, matching style.**
   - Run `shadcn init`, then add the upstream `popover` and `skeleton` into `src/components/ui/`.
   - Match ui-svelte's `components.json` where the React CLI supports it: base colour `stone` and icon library `lucide`. Use the nearest supported style if `nova` is not available.
   - Pin the `shadcn` version and record it in the README.
   - The Radix (or Base UI) primitive the chosen style uses comes in through the upstream popover; the components don't import it directly.

3. **Registry source layout: `src/registry/bible-text/`.**
   - Files: `bible-text.tsx`, `bible-inlines.tsx`, `bible-footnote.tsx`, `bible-text-skeleton.tsx`, `types.ts` and an `index.ts` barrel for the workspace and demo only.
   - Primitives and utilities are imported as `@/components/ui/popover` and `@/lib/utils`, which the CLI rewrites to the consumer's aliases.
   - Imports between files of the same item are relative (`./bible-inlines`). The trial installs (tasks 5.3 and 5.4) check that they survive. If the CLI flattens or renames the files so relative imports break, switch to explicit `target` paths in `registry.json`.

4. **Render props replace snippets.**
   - | Svelte snippet | React prop                                     |
     | -------------- | ---------------------------------------------- |
     | `heading`      | `renderHeading(block)`                         |
     | `mark`         | `renderMark(annotations, children: ReactNode)` |
     | `note`         | `renderNote(note)`                             |
     | `link`         | `renderLink(href, children: ReactNode)`        |
   - The other props keep their Svelte names and defaults: `links`, `linkHref`, `highlightLabel`, `footnoteLabel`, `idPrefix`, `verseHref`, `verseLabel`, `verseAriaLabel`, `highlights` and `red`.
   - `BibleTextProps` extends `ComponentPropsWithoutRef<"article">`, and `className` is merged with `cn`.
   - The generic `T extends BibleHighlight` is kept, so host annotation objects flow into the render props unchanged.
   - Rejected alternative: `components={{ Mark, Link }}` slots. A render function matches the snippet signatures one-to-one and keeps the README contract parallel.

5. **Server-first components, with a client footnote that takes rendered children.**
   - `bible-text.tsx`, `bible-inlines.tsx` and `bible-text-skeleton.tsx` use no hooks or effects, so they render in an RSC host.
   - `bible-footnote.tsx` is the only `"use client"` file. Its props are `label` and `children: ReactNode`.
   - `BibleInlines` renders the note's content on the server with the same `links`, `linkHref`, `renderLink` and `footnoteLabel`, then passes it to `BibleFootnote` as children. Function props never cross the client boundary, and note links still get the host's transform.
   - This differs from Svelte's `BibleFootnote({ note, label, options })`. Svelte has no server/client split, so it can pass functions; React cannot.
   - Rejected alternative: keep `note` + `options` and mark `BibleInlines` as client. That would force the whole passage to be a client component and make hosts ship the passage data in the client bundle.
   - Memoisation: `decoratePassage` runs once per render of `BibleText`. `useMemo` is left out because it isn't available in server components. Hosts can memoise above the component.

6. **Whitespace and text nodes.**
   - JSX drops whitespace-only lines between elements, so formatting can't add text inside spans the way Svelte markup can. The one `" "` separator between verse spans is an explicit `{" "}` outside the spans.
   - `renderToString` inserts `<!-- -->` comments between adjacent text nodes. Comments are not text nodes, so the invariant is unaffected. The tests walk text nodes only and also check the hydration path (decision 8).
   - Keys: segments use `${verse}:${offset}`, and blocks and inlines use their index. The lists are static per passage.

7. **Global styles through the registry item's `css` field.**
   - React has no scoped `<style>`. The `bible-text` item declares the `:where()` rules for `.wj`, `.verses-dimmed`, `.verse-target` and `.verse-target-single` in its `css` field, in the same order as Svelte. The CLI merges them into the consumer's global CSS.
   - The demo keeps the same rules in its `src/index.css`.
   - Rejected alternative: inline `<style>` elements in the component. They get duplicated per instance, are hard to override, and need special handling in RSC.
   - Fallback, if the pinned CLI doesn't apply `css` for this item type: ship a `registry:style` or `registry:file` CSS file and document importing it. Task 5.3 decides.

8. **Tests: `react-dom/server` plus happy-dom, plus one client render.**
   - Most tests render with `renderToString`, parse with a happy-dom `Window`, and assert the same cases as ui-svelte's `bible-text.test.ts`, using a copied invented `fromUsj` fixture.
   - One test hydrates or client-renders (`react-dom/client` in a happy-dom environment) to check the invariant without SSR comment nodes, and to check that the skeleton hydrates with no mismatch warnings.
   - The package has its own `vite.config.ts` test block with include `src/**/*.test.{ts,tsx}`. The root include `**/src/**/*.test.ts` doesn't match `.tsx`, and the root `pnpm test` reaches the package through `pnpm -r run test`.

9. **No automated Svelte↔React parity test.**
   - Each package tests the same contract against its own copy of the fixture. A live comparison would need the Svelte compiler in the React package's test setup, which couples the two packages.
   - The README states that the two are contract-equivalent, and the test cases are kept one-to-one, so drift shows up in review.

10. **Distribution: shadcn GitHub source registry at the repository root.**
    - The shadcn CLI reads `registry.json` straight from a github.com repository ([docs](https://ui.shadcn.com/docs/registry/github.md)). The file must be at the repository root; item file `path`s are relative to the repository root, for example `packages/ui-react/src/registry/bible-text/bible-text.tsx`.
    - Consumers run `npx shadcn@<pinned> add VictorUvarov/bible-core/bible-text#<tag-or-sha>`. The CLI resolves the ref to a SHA and reads files at that SHA. The repository is public, so this works anonymously.
    - The README recommends full SHAs or tags. An unpinned install follows the default branch.
    - No registry server, `public/r/` output or committed JSON is needed. This resolves ui-svelte's open hosting question for React.
    - The root `registry.json` is only for the React shadcn CLI. The shadcn-svelte registry stays in `packages/ui-svelte/registry.json` with its own build. Item names (`bible-text`, `bible-text-skeleton`) don't clash because the CLIs are separate.
    - If both frameworks later share one GitHub registry, rename the items to `react/bible-text`. Item names may contain `/`.
    - Checks:
      - `shadcn registry validate` runs against the root.
      - Before the change is pushed, a local trial install uses `shadcn build` output in a scratch directory served on localhost (task 5.3). This uses the same item schema as the GitHub source.
      - After the branch is pushed (with the user's approval), a GitHub ref install confirms the real path.
    - Rejected alternative: building `public/r/*.json` and hosting it. That needs a server and a deploy step for no benefit, since the repository is already public.
    - As in ui-svelte, Bible Core is not declared as an item dependency, because it isn't on npm. The item `docs` field explains the Git release install.

11. **Lint and format.**
    - Root `vp lint` and `vp fmt` cover `.tsx` already, and `vp fmt` covers the root `registry.json`.
    - Enable the Oxlint `react` plugin only if its default rules pass without ignores. Otherwise leave it for a later change.
    - Fix stylistic findings in the upstream primitives by adding blank lines, not ignores, which is the convention from the Svelte change.

## Risks / Trade-offs

- [The `css` field or relative imports are not handled as expected by the pinned shadcn CLI] → A trial install into a fresh Vite React app outside the workspace (task 5.3) is required before the README is written. Fallbacks are in decisions 3 and 7.
- [The GitHub doc only shows `registry:item` and `registry:file` examples with explicit `target`s, so alias rewriting for `registry:component` files from a GitHub source is not documented] → The pushed-ref install (task 5.4) checks it. The fallback is explicit `target`s using the `@components/` style placeholders the CLI supports, or `registry:file` with documented paths.
- [The default branch is unpinned and moves] → The README and the item `docs` tell consumers to pin a tag or full SHA.
- [Moving or renaming source files breaks installs at new refs] → Old refs keep working. `registry validate` in the verification sequence catches broken paths.
- [The footnote API differs between frameworks] → Document it in the README component table. The DOM produced is the same.
- [Root `tsconfig.json` includes `packages/*/src/**/*.ts` with `types: []` and no JSX setting, so it also picks up `ui-react/src/**/*.ts`] → The package typechecks with its own tsconfig. Check that editors and the root config don't report errors for `types.ts` and `utils.ts`. If they do, narrow the root include.
- [React 19's `renderToString` output or hydration differs from the Svelte DOM in attribute serialisation, for example boolean `data-verse-number=""`] → Tests query attribute presence, not serialised strings. Selection code reads the DOM, not HTML.
- [The root build takes longer with another Vite app] → Accepted, as for ui-svelte.

## Migration Plan

Nothing in this repository migrates. A React consumer:

1. Installs Bible Core from its Git release.
2. Runs `shadcn init`.
3. Runs `shadcn add VictorUvarov/bible-core/bible-text#<tag-or-sha>`.

Rollback means deleting the installed files.
