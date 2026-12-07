# Data provenance

The package code is licensed under the MIT License (see `LICENSE`). That license does not cover
the data described below, which keeps its own terms.

The package's KJV chapter verse counts were originally copied from Bible Atlas's
`cross-references-meta.json`. That file was generated from the verse list in
[Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata),
which the project identifies as CC BY-SA 4.0. Consider the history of that table when determining how to redistribute it.

The counts have also been independently checked against eBible's
[eng-kjv2006 USFM files](https://ebible.org/Scriptures/eng-kjv2006_usfm.zip).
The local source notice describes the text as public domain outside the United
Kingdom and notes restrictions on printing in the United Kingdom. To repeat the
comparison from a source workspace checkout, build Core from the workspace root,
then run (the verification script is not included in release artifacts):

```sh
node packages/bible-core/scripts/check-kjv-counts.mjs /path/to/kjv-usfm
```

The Free Use Bible API test fixture `free-use-bible.json` contains invented prose using the public API
schema, not a Bible translation. The USJ test fixtures contain shortened and adapted scripture excerpts. They are not included in the package archive. Their precise textual sources have not been recorded, so they should not be redistributed as identified Bible editions.

The fixtures in `src/adapters/__fixtures__/free-use-bible/` are unmodified responses
from the public Free Use Bible API (`https://bible.helloao.org/api/`), retrieved on
2026-12-07. Each `*.json` file is a standard chapter response and each `*.simple.json`
file is the same chapter in the API's simplified format. Their data is unchanged; only
JSON whitespace was reformatted. They are not included in the package archive.

| Files                                  | Translation                                                                              | License metadata reported by the API           |
| -------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `bsb-jhn-3`, `bsb-psa-23`, `bsb-luk-2` | Berean Standard Bible (`BSB`), <https://berean.bible/>                                   | `publicDomain: true`, attribution not required |
| `arb-vdv-psa-23`                       | Arabic Van Dyck Bible (`arb_vdv`), <https://ebible.org/Scriptures/details.php?id=arb-vd> | `publicDomain: true`, attribution not required |

This status comes from the API's metadata. It has not been confirmed with the
publishers.
