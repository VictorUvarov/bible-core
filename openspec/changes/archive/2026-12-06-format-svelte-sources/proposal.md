## Why

`pnpm run format` (`vp fmt`, backed by Oxfmt) never touches `.svelte` files. The root `.prettierignore` excludes `packages/ui-svelte/src/**/*.svelte`, and `vp fmt` reads that file. Oxfmt also skips Svelte unless `fmt.svelte` is enabled. As a result, Svelte components such as `bible-inlines.svelte` have 300+ character lines, single-line props destructuring and unformatted `<style>` blocks. `format:check` still passes, so nothing flags them. The exclusion was added because a whitespace-ignoring reformat could shift verse text offsets. Oxfmt 0.78, bundled with `vite-plus` 1.6.0, now formats Svelte, and its default whitespace-sensitive mode keeps every `ui-svelte` test passing. The exclusion is no longer needed.

## What Changes

- Add a `fmt` block to the root `vite.config.ts` that turns on Svelte formatting, sets the line width explicitly and ignores build output. It keeps the default whitespace-sensitive markup handling.
- Remove the `.svelte` exclusion from `.prettierignore`, so `vp fmt` and `vp fmt --check` cover Svelte components.
- Add `max_line_length` to `.editorconfig` so editors show the same limit that `fmt` enforces.
- Run the formatter once over all Svelte (and any other newly covered) files.
- Rewrite the `bible-inlines.svelte` markup by hand into one block per line: one `{#snippet}`, `{#if}` or `{#each}` branch per line, plus a helper snippet for annotated text runs. The formatter keeps the existing one-line block layout, so formatting alone does not make the file readable. The rendered DOM stays the same.
- Update the formatting conventions in `CONTRIBUTING.md`: Svelte is now covered, and markup whitespace rules apply.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `package-workspace`: the "Workspace package development" requirement now says that the root formatting command and its check cover Svelte component sources and must not change rendered text.

## Impact

- Config: root `vite.config.ts` (`fmt`), `.prettierignore`, `.editorconfig`.
- Source: every `.svelte` file under `packages/ui-svelte/src` is reformatted. `bible-inlines.svelte` is restructured by hand. Rendered output does not change.
- Docs: `CONTRIBUTING.md` conventions.
- Dependencies: none. Oxfmt 0.78 already ships with `vite-plus` 1.6.0.
- Consumers of the shadcn-svelte registry receive the reformatted component source on their next install. The component API and DOM do not change.
