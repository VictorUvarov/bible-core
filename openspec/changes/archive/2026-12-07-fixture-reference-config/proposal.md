## Why

Conformance uses default KJV reference bounds for every fixture even though Passage permits source numbering, including verse zero.

Severity: **nice**. Blocks bible-atlas adopting BibleText: **No**.

## What Changes

- Allow fixture-specific canonical config or explicit source-numbering expectations separately from structural validation.
- Preserve existing default behavior and keep application-specific policy in the host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `source-adapters`: Allow fixture-specific canonical config or explicit source-numbering expectations separately from structural validation.

## Impact

Adapter conformance fixtures and tests; relevant to a future ingestion swap.
