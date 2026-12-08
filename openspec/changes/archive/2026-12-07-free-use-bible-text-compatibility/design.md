## Context

The adapter emits layout structure and a heuristic marker space; verseText excludes breaks and concatenates segments. The conformance oracle removes newlines. See proposal.md.

## Goals / Non-Goals

**Goals:** Satisfy the delta spec without changing existing defaults.

**Non-Goals:** Implement Atlas-specific application behavior or perform a release.

## Decisions

Offer independent adapter options for separator projection and note spacing, defaulting to current no-separator and restoration behavior. Represent needed separator as explicit text in a verse segment at each source structural boundary while retaining blocks and `wj` boundaries. Match the simple-format oracle with newline-to-space conversion, never merely normalize actual output. Literal mode removes only inferred marker spaces.

## Risks / Trade-offs

- Simple text does not reveal all original spacing → record projection as provider-format compatibility, not universal recovery; test prose, adjacent whitespace, poetry, breaks and both options. Verify license and attribution before adding real fixtures.

## Migration Plan

Ship with the normal package and registry release; consumers opt in as documented. Revert the change if verification fails.

This conformance delta overlaps the archived `fixture-reference-config` change, which introduced fixture-specific numbering. That behavior is kept intact. When this change is archived, rebase its conformance delta against the updated full requirement so both fixture-specific numbering and explicit text normalization survive.
