## MODIFIED Requirements

### Requirement: Text offset invariant

For every verse span, the non-empty text nodes inside it, excluding descendants of the verse-number element, note elements (`[data-bible-note]`) and presentation spaces (`[data-bible-space]`), SHALL concatenate to exactly the visible text of that segment. Concatenating every span of a verse in document order SHALL equal Bible Core's `verseText` for that verse. Highlights, links, words of Jesus, footnotes, presentation spaces and host-rendered notes SHALL NOT add or remove characters. This SHALL hold for both server-rendered and client-rendered output.

#### Scenario: Decorated verse

- **WHEN** a verse with a link, a footnote, words of Jesus and two overlapping highlights is rendered
- **THEN** the text collected from its spans equals `verseText(passage, verse)`

#### Scenario: Server-rendered markup

- **WHEN** a passage is rendered to an HTML string on the server and parsed into a DOM
- **THEN** the offset invariant holds, ignoring comment nodes the renderer inserts between adjacent text

#### Scenario: Presentation space

- **WHEN** a verse containing a `space` inline is rendered
- **THEN** a `[data-bible-space]` element containing one space is present, and the collected text still equals `verseText(passage, verse)`

### Requirement: Registry distribution

The repository SHALL be a shadcn GitHub source registry: a `registry.json` at the repository root SHALL define a `bible-text` item (the passage, inline and footnote components with shared types) and a `bible-text-skeleton` item. The `bible-text` item's renderer files SHALL be sourced from the installable Bible Text package, so the repository keeps one renderer implementation. Only the popover footnote and the registry's styled wrapper SHALL come from the React UI package. Consumers SHALL be able to install either item from a pinned Git ref with no registry server or committed generated JSON, and SHALL keep importing the passage component from the same installed path as before. Items SHALL declare upstream shadcn primitives as registry dependencies and npm packages as dependencies. Items SHALL document that Bible Core must be installed from its Git release. Installed files SHALL import primitives and utilities through the consumer's configured aliases, and imports between an item's own files SHALL resolve after installation.

#### Scenario: Validate the registry

- **WHEN** a maintainer runs the shadcn registry validation against the repository root
- **THEN** it passes, and every file path an item references exists in the repository

#### Scenario: Install from GitHub

- **WHEN** a React app with a `components.json` runs `shadcn add VictorUvarov/bible-core/bible-text#<ref>` for a ref that contains the registry
- **THEN** the item's files are written under the app's configured aliases and type check against the app's primitives

#### Scenario: Pinned ref

- **WHEN** a consumer installs with a tag or full commit SHA
- **THEN** the installed source is the source at that ref, whatever is on the default branch

#### Scenario: Single renderer source

- **WHEN** the registry's `bible-text` item is inspected
- **THEN** its passage and inline renderer files are paths inside the Bible Text package, and no other copy of that renderer exists in the repository

### Requirement: Workspace verification

The React UI package and the Bible Text package SHALL take part in the root `build`, `typecheck`, `lint`, `format:check` and `test` commands. Automated tests SHALL cover the markup contract, the offset invariant, highlights, link toggling, ID prefixes and the skeleton, together with the registry wrapper's popover footnote. All dependencies in their manifests SHALL be pinned to exact versions.

#### Scenario: Root checks

- **WHEN** a contributor runs the root verification commands
- **THEN** both packages are built, type checked and tested, and any failure gives a nonzero exit status
