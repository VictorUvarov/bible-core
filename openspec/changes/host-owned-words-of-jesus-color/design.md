## Context

Both registry styles use the same fallback. See proposal.md.

## Goals / Non-Goals

**Goals:** Satisfy the delta spec without changing existing defaults.

**Non-Goals:** Implement Atlas-specific application behavior or perform a release.

## Decisions

Document `--bible-words-of-jesus: inherit` at a common ancestor and test the actual cascade in both registry delivery paths. Keep fallback and selectors unchanged; removing the fallback would change defaults.

## Risks / Trade-offs

- A nested CSS variable override can supersede the host setting → demonstrate placement and precedence with computed-color tests.

## Migration Plan

Ship with the normal package and registry release; consumers opt in as documented. Revert the change if verification fails.
