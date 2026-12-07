## Context

Svelte tests render on the server with a mocked content shell. React already mounts, opens and checks a portal in happy-dom. See proposal.md.

## Goals / Non-Goals

**Goals:** Satisfy the delta spec without changing existing defaults.

**Non-Goals:** Implement Atlas-specific application behavior or perform a release.

## Decisions

Add mounted reactive updates in both frameworks; capture stable outer verse, marks and triggers, not the intentionally replaced link element. Add real-browser tests of both registry implementations with real primitives and pointer, Enter/Space, Escape and focus behavior; measure only verse text, excluding number and trigger.

## Risks / Trade-offs

- Portal focus behavior can differ in simulated DOM → use a real browser and stable accessibility selectors.

## Migration Plan

Ship with the normal package and registry release; consumers opt in as documented. Revert the change if verification fails.
