## Context

ReferenceConfig changes canon and positive bounds but validateUsfmRef rejects verse 0 syntactically. See proposal.md.

## Goals / Non-Goals

**Goals:** Satisfy the delta spec without changing existing defaults.

**Non-Goals:** Implement Atlas-specific application behavior or perform a release.

## Decisions

Use fixture-level canonical config for positive canonical references, or an explicit expected source-number list for noncanonical numbering; always run structural validation independently. Preserve default canonical behavior for existing fixtures; do not broaden the public reference parser.

## Risks / Trade-offs

- Explicit expectations can become tautological → keep the expected verse list independently declared and include negative tests.

## Migration Plan

Ship with the normal package and registry release; consumers opt in as documented. Revert the change if verification fails.

The two adapter conformance deltas overlap. When either change is archived, rebase the other delta against the updated full requirement so both fixture-specific numbering and explicit text normalization survive.
