## Why

Default red styling prevents hosts from disabling red letters through their existing CSS.

Severity: **should**. Blocks bible-atlas adopting BibleText: **Yes**.

## What Changes

- Document and verify an opt-in inherited color on both registries while preserving default red, markup and offsets.
- Preserve existing default behavior and keep application-specific policy in the host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `bible-text-registry`: Document and verify an opt-in inherited color on both registries while preserving default red, markup and offsets.
- `bible-text-registry-react`: Document and verify an opt-in inherited color on both registries while preserving default red, markup and offsets.

## Impact

Svelte and React registry styles, customization documentation and browser tests.
