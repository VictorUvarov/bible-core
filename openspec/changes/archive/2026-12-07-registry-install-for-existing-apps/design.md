## Context

The installer rewrites aliases, but cannot create missing exports; Atlas currently declares `$lib` aliases while its code uses `#lib`. See proposal.md.

## Goals / Non-Goals

**Goals:** Satisfy the delta spec without changing existing defaults.

**Non-Goals:** Implement Atlas-specific application behavior or perform a release.

## Decisions

Keep existing aliased import and document `export { cn } from "cn"`, including dependency; configure fixture `components.json` and TypeScript for `#lib` plus CLI-required `$lib` validation. Install built items using the pinned CLI, explicitly decline overwrites, checksum customized primitives, then run svelte-check. Direct imports were considered but would change registry conventions.

## Risks / Trade-offs

- CLI behavior may vary → pin the version, make prompts reproducible and report failure if the preservation path cannot be automated.

## Migration Plan

Ship with the normal package and registry release; consumers opt in as documented. Revert the change if verification fails.
