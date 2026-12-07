## Why

Reactive link toggles and keyboard operation of real portaled footnotes lack full mounted and browser coverage. React already has a mounted test including a click-open portal.

Severity: **should**. Blocks bible-atlas adopting BibleText: **No**.

## What Changes

- Add mounted reactive tests in both frameworks and real browser keyboard and pointer interaction coverage.
- Preserve existing default behavior and keep application-specific policy in the host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `bible-text-registry`: Add mounted reactive tests in both frameworks and real browser keyboard and pointer interaction coverage.
- `bible-text-registry-react`: Add mounted reactive tests in both frameworks and real browser keyboard and pointer interaction coverage.

## Impact

Svelte and React test harnesses, fixtures and browser tests.
