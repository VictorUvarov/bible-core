## Why

Structural separators and footnote restoration change source text and UTF-16 offsets for some translations. This matters for a future ingestion swap.

Severity: **should**. Blocks bible-atlas adopting BibleText: **No**.

## What Changes

- Add opt-in layout separator projection and explicit note-spacing policy while retaining current defaults; correct conformance descriptions and add licensed fixtures.
- Preserve existing default behavior and keep application-specific policy in the host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `source-adapters`: Add opt-in layout separator projection and explicit note-spacing policy while retaining current defaults; correct conformance descriptions and add licensed fixtures.

## Impact

Free Use Bible adapter, conformance tests, real fixtures, NOTICE and passage model documentation.
