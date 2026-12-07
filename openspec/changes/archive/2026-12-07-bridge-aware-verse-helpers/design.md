## Context

Verse identity holds optional end and the existing functions key by `segment.verse`. See proposal.md.

## Goals / Non-Goals

**Goals:** Satisfy the delta spec without changing existing defaults.

**Non-Goals:** Implement Atlas-specific application behavior or perform a release.

## Decisions

Add lookup returning the start segment or identity and group selection returning complete segments in passage order. Group by owning start key, including continuations across paragraphs, poetry and table cells; deduplicate selected bridge coverage. Keep existing helpers unchanged, unlike automatic bridge aliasing.

## Risks / Trade-offs

- Overlapping identities can be ambiguous → specify deterministic first group in document order and test; avoid duplicating text or inventing subverse text.

## Migration Plan

Ship with the normal package and registry release; consumers opt in as documented. Revert the change if verification fails.
