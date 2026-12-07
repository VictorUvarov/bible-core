## Why

Existing text and decoration helpers address a bridge by its start only, so covered verse 12 cannot be looked up directly in an 11–12 bridge.

Severity: **should**. Blocks bible-atlas adopting BibleText: **No**.

## What Changes

- Add explicit coverage lookup and unique group selection; document bridge highlight keys without changing existing helpers.
- Preserve existing default behavior and keep application-specific policy in the host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `passage-model`: Add explicit coverage lookup and unique group selection; document bridge highlight keys without changing existing helpers.

## Impact

Passage helpers and exports, tests and documentation; relevant to a future ingestion swap.
