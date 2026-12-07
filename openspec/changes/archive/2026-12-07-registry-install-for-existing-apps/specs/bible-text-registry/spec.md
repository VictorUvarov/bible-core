## ADDED Requirements

### Requirement: Existing application installation

The Svelte registry SHALL support installation into an existing app configured with `#lib` aliases, compatible customized Popover and Skeleton primitives, and direct `cn` imports. Installation instructions SHALL identify required utility exports and alias configuration. A reproducible consumer fixture SHALL demonstrate successful installation without replacing those primitives and type-check the installed components.

#### Scenario: Install with existing primitives

- **WHEN** both registry items are installed into the configured fixture while declining primitive overwrites
- **THEN** customized primitive files remain byte-identical and the installed application type-checks

### Requirement: Migration boundary documentation

Documentation SHALL state that hash highlight effects and selection-to-offset controllers remain host-owned. It SHALL describe the absence of a separator after a block's final segment and the resulting HTML snapshot difference. Consumers handling continuation segments SHALL read every `[data-verse]` span and its `data-offset`, excluding `[data-verse-number]` and note triggers when measuring text.

#### Scenario: Split verse selection

- **WHEN** a host maps a selection across multiple segments
- **THEN** documented guidance uses all segment offsets and excludes verse number links and note triggers from text measurement
