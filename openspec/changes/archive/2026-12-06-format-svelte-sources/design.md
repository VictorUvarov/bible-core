## Context

- `vp fmt` runs Oxfmt 0.78.0, which ships with `vite-plus` 1.6.0. The root `vite.config.ts` has `lint` and `test` blocks but no `fmt` block, so Oxfmt uses its defaults.
- `vp fmt` reads `.gitignore` and `.prettierignore`. The root `.prettierignore` contains `packages/ui-svelte/src/**/*.svelte`, with a comment saying a Prettier reflow "breaks verse offsets". As a result, `vp fmt --check` currently checks 87 files and no Svelte files.
- Oxfmt formats Svelte only when `svelte: true` (or a `SvelteConfig` object) is set. The available options are `allowShorthand`, `indentScriptAndStyle` and `sortOrder`, plus the global `htmlWhitespaceSensitivity`, `printWidth` and `singleAttributePerLine`.
- Oxfmt reads indentation from `.editorconfig`; a test with `indent_size = 4` produced 4-space output. It ignores `max_line_length`, so the line width has to be set in `fmt.printWidth`.
- `bible-text.test.ts` checks the rendered DOM: verse text, UTF-16 `data-offset` values, and exactly one separator text node between consecutive verse spans.

Experiments on a scratch copy of `packages/ui-svelte` (the real tree was not touched):

| Config                                                      | Tests (16)                                                       | Readability of `bible-inlines.svelte`                                                        |
| ----------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `svelte: true`, default `htmlWhitespaceSensitivity` (`css`) | all pass                                                         | Script and style are fixed. Markup keeps its one-line blocks, with `</span\n>`-style hugging |
| `svelte: true`, `htmlWhitespaceSensitivity: "ignore"`       | **1 fails** (verse separator count 3 → 5 in `bible-text.svelte`) | Slightly better                                                                              |
| Hand-restructured `bible-inlines.svelte` + default mode     | all pass                                                         | Readable. The formatter's only edits are moving `>` on 2 closing tags                        |

## Goals / Non-Goals

**Goals:**

- Make `vp fmt` / `vp fmt --check` cover every `.svelte` file in the workspace.
- Get readable Svelte sources without changing rendered output.
- Keep one source of truth for style: `.editorconfig` for charset, EOL, indentation and final newline, and `fmt` for everything Oxfmt cannot read from it.

**Non-Goals:**

- Svelte linting (for example, `eslint-plugin-svelte`). Oxlint does not lint `.svelte` markup today, and that is a separate change.
- Changing the existing TS/JS style (quotes, semicolons, trailing commas). The `fmt` block only adds Svelte support and pins the current default width.
- Changing component behavior, props or the registry API.

## Decisions

1. **Configure the formatter in the root `vite.config.ts` `fmt` block**, not in `.oxfmtrc.json`, because `vp fmt` already reads `lint` and `test` config from that file. Planned shape:

   ```ts
   fmt: {
     printWidth: 100,
     svelte: true,
     ignorePatterns: ["dist/**", "**/dist/**", "**/.svelte-kit/**"],
   },
   ```

   `printWidth: 100` is Oxfmt's current default. Pinning it keeps already-formatted TS stable and makes the limit explicit. `htmlWhitespaceSensitivity` stays at its default (`css`) on purpose.
   _Alternative:_ `htmlWhitespaceSensitivity: "ignore"` produces prettier markup but changed the rendered separator whitespace and failed a test. Rejected.

2. **Remove the `.svelte` line from `.prettierignore`.** Keep the file itself only if it still lists other paths; otherwise delete it. Svelte safety now comes from whitespace-sensitive formatting and the offset tests, not from skipping the files.
   _Alternative:_ keep the ignore and use a `fmt.overrides` entry for Svelte. Rejected, because `.prettierignore` patterns win and the files would stay excluded.

3. **Add `max_line_length = 100` to `.editorconfig`** under `[*]`, so editor rulers and wrapping match `printWidth`. Oxfmt does not read this setting, so `fmt.printWidth` remains the enforced value. A comment in `vite.config.ts` notes that the two must match.

4. **Restructure `bible-inlines.svelte` by hand into block-per-line markup.** Each `{#snippet}`, `{#if}`/`{:else}` branch and `{#each}` body goes on its own indented line. The annotated-text branch moves into a `textNode` snippet; `wjText` renders its string with optional words-of-Jesus styling, matching the `wj` class. This is safe because Svelte 5 removes whitespace at the start and end of block and snippet fragments. Text inside elements stays tight (`<em>{@render …}</em>`, `<mark …>{@render run()}</mark>`) because whitespace inside an element is preserved in `css` mode. The scratch version of this layout passed all 16 tests and needed only two small formatter adjustments. The top-of-file whitespace warning comment is rewritten to state the actual rule: "keep element children tight; block boundaries may break lines".
   _Alternative:_ format only and accept the result. Rejected, because the markup stays unreadable, which was the original complaint.
   _Alternative:_ convert inline nodes into separate components. Rejected as too large, and it adds component boundaries that this change does not need.

5. **Leave `bible-text.svelte` and the other Svelte files primarily to the formatter**, plus a quick manual look. Their markup already uses line breaks inside tags. The quality pass also separates the `verses` snippet and each-block boundaries and extracts the footnote popover body into a `body()` snippet. The verse separator condition stays adjacent to `<span>` to avoid adding text between siblings. These layouts and formatter output in `css` mode passed all tests.

## Risks / Trade-offs

- [A later edit adds whitespace between inline siblings and changes verse text] → The offset and separator tests in `bible-text.test.ts` catch it. The rewritten comment in `bible-inlines.svelte` documents the rule.
- [Editor Prettier extensions, now that `.prettierignore` no longer excludes Svelte, reformat with different settings] → With default settings, Prettier + `prettier-plugin-svelte` is also whitespace-sensitive. `CONTRIBUTING.md` will recommend the Oxc editor extension, or running `pnpm run format`, as the formatter.
- [Default-mode output hugs closing tags (`</mark\n>`)] → This is a cosmetic artifact of whitespace safety. Keeping element children short on a line avoids most of it.
- [A future Oxfmt release changes Svelte output] → `vite-plus` is pinned exactly. Formatter diffs appear only on a deliberate upgrade.
- [Registry consumers who re-add components see a large source diff] → The diff is formatting only, with no API or DOM change. Mention it in the PR description.

## Migration Plan

Land the config change, the one-time reformat and the `bible-inlines.svelte` rewrite in one PR, so `format:check` is green at every commit. To roll back, revert the PR.
