# Data provenance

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

The Free Use Bible API test fixture contains invented prose using the public API
schema, not a Bible translation. The USJ test fixtures contain shortened and adapted scripture excerpts. They are not included in the package archive. Their precise textual sources have not been recorded, so they should not be redistributed as identified Bible editions.
