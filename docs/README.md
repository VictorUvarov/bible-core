# Documentation

Documentation for the Bible Core workspace is indexed here. Start with the [root README](../README.md) for an overview and a quick start.

## Using Bible Core

- [Passage model](./passage-model.md): what adapters produce, and the guarantees renderers can rely on.
- [Adapter development](./adapters.md): using adapters, writing one, and the conformance tests.
- [Component customization](./customization.md): styling hooks, props, render overrides and accessibility for React and Svelte.
- [Package README](../packages/bible-core/README.md): installation and usage of `@bible-atlas/bible-core`.
- [API reference](../packages/bible-core/docs/API.md): signatures, types and edge cases for every export.
- [UI React README](../packages/ui-react/README.md): React component props, RSC usage and registry installation.
- [UI Svelte README](../packages/ui-svelte/README.md): Svelte component props, the DOM and offset contract, and registry installation.

## Architecture and planning

- [Architecture](./architecture.md): workspace layout, package boundaries, data model and data flow.
- [Roadmap](./roadmap.md): status, known limitations and planned work.

- [Bible Text package](../packages/bible-text/README.md): installable React/Preact renderer, props and offset contract.

## Integrations

- [Seed Bible](./integrations/seed-bible.md): integration proposal for Seed Bible and the Free Use Bible API.

## Licensing

- [License](../LICENSE): MIT, for the code.
- [Data provenance notice](../packages/bible-core/docs/NOTICE.md): sources of bundled verse counts and test fixtures.

## Development

- [Development guide](./development.md): setup, commands, testing, CI and workspace structure.
- [Releasing](./guides/releasing.md): building a standalone release tree and publishing it as a Git release.
- [Contributing](../CONTRIBUTING.md): how to propose and submit a change.
