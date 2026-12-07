## 1. Formatter configuration

- [x] 1.1 Add a `fmt` block to the root `vite.config.ts` with `printWidth: 100`, `svelte: true` and `ignorePatterns` for `dist` and `.svelte-kit`. Leave `htmlWhitespaceSensitivity` at its default. Add a comment saying that `printWidth` must match `.editorconfig` `max_line_length`. Verify that `pnpm exec vp fmt --list-different` now lists `.svelte` files and that `pnpm run lint` still passes.
- [x] 1.2 Remove the `packages/ui-svelte/src/**/*.svelte` line and its comment from `.prettierignore`, and delete the file if nothing is left. Verify that `pnpm run format:check` now reports a file count that includes the Svelte components.
- [x] 1.3 Add `max_line_length = 100` under `[*]` in `.editorconfig`. Verify that `.editorconfig` and `fmt.printWidth` agree.

## 2. Reformat sources

- [x] 2.1 Rewrite the `bible-inlines.svelte` markup by hand. Put one `{#snippet}`, `{#if}`/`{:else}` branch and `{#each}` body per indented line, move annotated text runs into a `textNode` snippet, keep element children tight, and update the whitespace comment to describe the actual rule. Verify with `pnpm --filter @bible-atlas/ui-svelte test`: all offset, verse-text and separator tests must pass without test changes.
- [x] 2.2 Run `pnpm run format` across the workspace and review the diff of every changed `.svelte` file (`bible-text.svelte`, `bible-text-skeleton.svelte`, `bible-footnote.svelte`, routes) for readability. Verify that `pnpm run format:check` passes.
- [x] 2.3 Run the full root checks (`pnpm run typecheck`, `pnpm run lint`, `pnpm test`). Verify that all pass, including `svelte-check --fail-on-warnings`, which must still accept the `a11y_no_noninteractive_tabindex` ignore comment in its new position.

## 3. Documentation

- [x] 3.1 Update the formatting bullet in `CONTRIBUTING.md` to say that `vp fmt` covers `.svelte` files and that line width comes from `fmt.printWidth`. Add a short note on Svelte markup whitespace: keep element children tight, block boundaries may break lines, and whitespace inside verse spans becomes verse text and shifts UTF-16 offsets. Recommend the Oxc editor extension, or `pnpm run format`, over editor Prettier. Verify that `pnpm run format:check` passes on the edited Markdown.
