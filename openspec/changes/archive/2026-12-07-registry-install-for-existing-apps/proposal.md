## Why

Existing applications can lack the aliased cn export and contain customized primitives that must survive installation.

Severity: **should**. Blocks bible-atlas adopting BibleText: **Yes**.

## What Changes

- Specify the cn prerequisite, reproducible existing-app installation and migration boundaries.
- Preserve existing default behavior and keep application-specific policy in the host.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `bible-text-registry`: Specify the cn prerequisite, reproducible existing-app installation and migration boundaries.

## Impact

Svelte registry documentation, install fixture, tooling and type checks.
