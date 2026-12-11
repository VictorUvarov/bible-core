<p align="center">
  <img src="./assets/images/logo.png" alt="Bible Core logo" width="480" />
</p>

# Bible Core

Shared building blocks for Bible reader applications. Book metadata, references, passages and adapters are provided. React and Svelte components are included for host styling.

## Why it exists

The same mechanics are implemented in most Bible applications. Book order, references, navigation, scripture structure and verse rendering are repeated. Each implementation is tied to one data provider and one design.

Those mechanics are separated from the provider and design by Bible Core. To build a reader with it:

1. Install Bible Core.
2. Convert your provider's data with an adapter.
3. Render the result with the React or Svelte components.
4. Style it your way.

Existing applications can adopt it one piece at a time.

## Principles

- **Provider-independent.** Every provider is converted to the same `Passage` model.
- **Framework-friendly.** The core has no runtime dependencies and no framework code.
- **Unopinionated about design.** Styling hooks and render props are exposed. Visual design is controlled by the application.
- **Accessible.** Real headings, labeled verse links, keyboard-operable footnotes, and `lang`/`dir` support.
- **Small in scope.** Reading mechanics are provided by Bible Core. Everything else is managed by the application.

## Architecture

```mermaid
graph LR
  provider["Scripture provider<br/>API · USJ files · app database"] --> adapter["Adapter<br/>fromFreeUseBible · fromUsj · your own"]
  adapter --> passage["Passage"]
  core["Core utilities<br/>books · refs · text helpers"] --- passage
  passage --> components["Components<br/>React · Svelte"]
  components --> app["Your application<br/>styling · state · storage"]
```

| Layer                | Package or location                                                                        | Owns                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Core utilities       | `@bible-atlas/bible-core`                                                                  | Book metadata, references, navigation, the `Passage` model and helpers |
| Provider adapters    | `@bible-atlas/bible-core/adapters/*`                                                       | Mapping one provider's data into a `Passage`                           |
| Framework components | [`ui-react`](./packages/ui-react/README.md), [`ui-svelte`](./packages/ui-svelte/README.md) | Rendering, DOM contract, accessibility, styling hooks                  |
| Application          | Your code                                                                                  | Fetching, caching, state, highlights storage, notes, search, design    |

Commentaries, accounts, bookmarks, notes, devotionals, search, audio and persistence are excluded. See [Architecture](./docs/architecture.md#package-boundaries) for the full boundaries.

## Installation

Bible Core is not published to npm. Choose a published `bible-core-v<version>` tag or artifact commit and install the standalone release from Git:

```sh
pnpm add 'git+https://github.com/VictorUvarov/bible-core.git#bible-core-v<version>'
```

Replace `<version>` with a published version, and commit both `package.json` and `pnpm-lock.yaml`. For an installable renderer, use the [Bible Text trial](./packages/bible-text/README.md). Registry components are copied into your app with the shadcn CLI. See the [React](./packages/ui-react/README.md#install-into-an-app) and [Svelte](./packages/ui-svelte/README.md#install-into-an-app) instructions.

Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` is required.

## Quick start

Load a chapter from the [Free Use Bible API](https://bible.helloao.org/docs/) and convert it:

```ts
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { bookByUsfm } from "@bible-atlas/bible-core/books";
import { verseText } from "@bible-atlas/bible-core/passage";
import { adjacentChapters, parseUsfmRef } from "@bible-atlas/bible-core/refs";

const ref = parseUsfmRef("JHN.3.16");
if (!ref) throw new Error("Invalid reference");

const response = await fetch(`https://bible.helloao.org/api/BSB/${ref.book}/${ref.chapter}.json`);
const passage = fromFreeUseBible(await response.json());

verseText(passage, 16); // "For God so loved the world …"
passage.translation?.direction; // "ltr"

const book = bookByUsfm(passage.book);
const { next } = adjacentChapters(book!.osis, passage.chapter);
next?.book.usfm; // "JHN", chapter 4
```

### React

```tsx
import type { Passage } from "@bible-atlas/bible-core/passage";
import { BibleText } from "@/components/bible-text";

export function Chapter({ passage }: { passage: Passage }) {
  return <BibleText passage={passage} lang="en" className="my-reader" />;
}
```

### Svelte

```svelte
<script lang="ts">
  import type { Passage } from "@bible-atlas/bible-core/passage";
  import BibleText from "$lib/components/bible-text.svelte";

  let { passage }: { passage: Passage } = $props();
</script>

<BibleText {passage} lang="en" class="my-reader" />
```

## Provider adapters

| Provider                                              | Adapter                              |
| ----------------------------------------------------- | ------------------------------------ |
| [USJ](https://docs.usfm.bible/usfm/latest/) documents | `fromUsj`, `fromUsjChapters`         |
| [Free Use Bible API](https://bible.helloao.org/docs/) | `fromFreeUseBible`                   |
| Anything else                                         | [Write your own](./docs/adapters.md) |

Already-loaded data is converted by adapters. No network requests are made. Unsupported content is rejected with a located `SourceError`. Every adapter is checked by the shared [conformance suite](./docs/adapters.md#conformance-tests).

## Styling

Semantic HTML is rendered with stable styling hooks. These include `[data-slot="bible-paragraph"]`, `[data-verse]` and `[data-verse-number]`. Restyle them with plain CSS:

```css
[data-slot="bible-text"] {
  font-family: "Literata", serif;
  --bible-words-of-jesus: #b91c1c;
}

[data-verse-number] {
  color: gray;
}
```

Every hook, prop and render override is listed in [Component customization](./docs/customization.md).

## Documentation

| Topic                                              | For                                             |
| -------------------------------------------------- | ----------------------------------------------- |
| [Passage model](./docs/passage-model.md)           | What adapters produce and renderers can rely on |
| [Adapter development](./docs/adapters.md)          | Connecting a new provider                       |
| [Component customization](./docs/customization.md) | Styling and overriding the components           |
| [API reference](./packages/bible-core/docs/API.md) | Every export and its edge cases                 |
| [Architecture](./docs/architecture.md)             | Package boundaries and data flow                |
| [Development](./docs/development.md)               | Setup, commands and testing                     |
| [Contributing](./CONTRIBUTING.md)                  | Submitting a change                             |
| [Releasing](./docs/guides/releasing.md)            | Producing a Git release                         |
| [Roadmap](./docs/roadmap.md)                       | Status, limitations and planned work            |
| [Integrations](./docs/README.md#integrations)      | Seed Bible and the Free Use Bible API           |

## Status

Bible Core is pre-release. The `Passage` model and the component DOM contract are stable and tested. Known limitations:

- USFM machine references, such as `JHN.3.16`, are supported. Human-typed references are not parsed.
- A complete canon with chapters starting at 1 is required for navigation.
- Word-level data is not supported.
- Registry components require Tailwind and shadcn. The installable Bible Text trial has optional plain CSS.

See the [roadmap](./docs/roadmap.md) for planned work.

## License and attribution

The code is licensed under the [MIT License](./LICENSE). Bundled data is not covered by that license. The KJV verse-count provenance is described in the [data provenance notice](./packages/bible-core/docs/NOTICE.md). Read it before redistributing the package.
