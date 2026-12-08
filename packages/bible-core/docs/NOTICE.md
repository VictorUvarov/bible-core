# Data provenance

The package code is licensed under the MIT License (see `LICENSE`). That license does not cover
the data described below, which keeps its own terms.

The package's KJV chapter verse counts were originally taken from data generated
from the verse list in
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

The BSB and Arabic status above comes from the API's metadata. It has not been confirmed with the publishers.

Additional unmodified chapter responses were retrieved on 2026-12-07 after checking
[available_translations.json](https://bible.helloao.org/api/available_translations.json)
and the linked eBible source license pages. The fixture data is redistributed under
its own terms, separate from the package's MIT code license. Only JSON whitespace
is reformatted. The BSB Psalm 23 standard and simple responses were fetched again
and confirmed equal to the existing fixtures.

| Files                                               | Translation                                                                        | License and attribution                                                                                                                                                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tam-irv-gen-1.json`, `tam-irv-gen-1.simple.json`   | Tamil Indian Revised Version Bible / இண்டியன் ரிவைஸ்டு வெர்ஸன் (IRV) - தமிழ் (`tam_irv`) | Copyright © 2017, 2019 Bridge Connectivity Solutions. Translation by Bridge Connectivity Solutions; contributor Bridge Connectivity Solutions Pvt. Ltd. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). |
| `ukr-pan-gen-25.json`, `ukr-pan-gen-25.simple.json` | Ukrainian Bible by P. Kulish / Біблія в пер. П.Куліша та І.Пулюя, 1905 (`ukr_pan`) | Public domain. Translation by Panteleimon Kulish; contributors Ivan Semenovych Nechui-Levytsky and Ivan Pavlovych Puluj. Attribution is not required by the API.                                                         |

Tamil sources: [standard Genesis 1](https://bible.helloao.org/api/tam_irv/GEN/1.json),
[simple Genesis 1](https://bible.helloao.org/api/tam_irv/GEN/1.simple.json),
[eBible source and license](https://ebible.org/Scriptures/details.php?id=tam2017).
The API's `licenseUrl` points to that source page. Its license metadata requires
attribution and share-alike, and allows commercial use and derivatives. The source
explicitly permits redistribution in any format under CC BY-SA 4.0. These fixture
responses are unchanged. Retain the copyright, source information and license when
redistributing them. Distribute contributions to this translation under the same license.

Ukrainian sources: [standard Genesis 25](https://bible.helloao.org/api/ukr_pan/GEN/25.json),
[simple Genesis 25](https://bible.helloao.org/api/ukr_pan/GEN/25.simple.json),
[eBible source and public-domain statement](https://ebible.org/Scriptures/details.php?id=ukr1871).
The API's `licenseUrl` points to that source page. Both the API and the source identify
the translation as public domain; redistribution is permitted.

BSB Psalm 23 sources: [standard](https://bible.helloao.org/api/BSB/PSA/23.json)
and [simple](https://bible.helloao.org/api/BSB/PSA/23.simple.json).
