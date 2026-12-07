# Bible Atlas integration

Bible Atlas is the first consumer of Bible Core. An adoption plan that preserves Atlas features is proposed here. It is based on the Atlas source at the time of writing. No Atlas code has been changed.

## Current state

- Atlas keeps its own copy of Bible Core in `packages/bible-core` and uses it through `workspace:*`. That copy has drifted: all ten source and test files differ from this repository.
- Atlas imports `decorate`, `inlineText`, book lookups, `CHAPTER_VERSE_COUNTS`, `MAX_VERSE_NUMBER` and the passage types.
- Atlas stores verses as paragraphs of `{ num, end?, text, title?, wj? }`. The text uses Atlas link, emphasis and footnote markup. `fromAtlasChapter` in `src/lib/bible/atlas.ts` converts this to Bible Core blocks.
- `ChapterText.svelte` renders the chapter. The registry `BibleText` component was extracted from it, so the DOM is nearly the same.

## Classification

| Functionality                                          | Location in Atlas                                       | Classification | Recommendation                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------- |
| Book metadata, USFM lookup, verse counts               | `packages/bible-core`                                   | Generic        | Use a pinned Bible Core release.                                                              |
| Verse lists in URL hashes (`#v1-3,5`)                  | `parseVerseList`, `formatVerseRanges` in `verseHash.ts` | Generic        | Replace with `parseVerseSelection` and `formatVerseSelection`. Keep the `#v` prefix in Atlas. |
| Bridge labels and covered verses (`11-12`)             | `verseRange.ts`                                         | Generic        | Keep for now. The components already do this internally; see [next steps](#next-steps).       |
| Chapter bounds in reader refs                          | `chapterIn` in `books.ts`                               | Generic        | Validate with `validateUsfmRef`. Keep the `JHN.1.KJV` route format in Atlas.                  |
| Chapter rendering                                      | `ChapterText.svelte`                                    | Generic        | Replace with the registry `BibleText`.                                                        |
| Atlas markup adapter                                   | `src/lib/bible/atlas.ts`                                | Application    | Keep in Atlas. Return a full `Passage` instead of blocks.                                     |
| Translation list, coverage, default version per locale | `books.ts`                                              | Application    | Keep in Atlas.                                                                                |
| Reader routes, cookies, localized links                | `books.ts`, paraglide                                   | Application    | Keep in Atlas.                                                                                |
| Interlinear, lexicon, Strong's, word sheets            | `InterlinearChapter.svelte`, `WordSheet.svelte`         | Application    | Keep in Atlas.                                                                                |
| Highlight persistence, notes, verse panel and toolbar  | `highlights/`, `versePanel`, `VerseToolbar`             | Application    | Keep in Atlas. Pass highlights to `BibleText`.                                                |
| Reader settings (links, red letters, view)             | `*Setting.svelte`                                       | Application    | Keep in Atlas. Map them to component props.                                                   |

## Recommended migration

Each step can be shipped and reverted independently.

1. **Use a Bible Core release.** Replace `packages/bible-core` with a pinned Git release. Run Atlas's unit and end-to-end tests. Expect type changes from the drift, such as `DecoratedVerseSegment`.
2. **Validate the Atlas adapter.** Add `validatePassage` to `atlas.test.ts` for real stored chapters. Atlas data is checked against the same guarantees as other providers.
3. **Replace the verse-list helpers.** Wrap `parseVerseSelection(hash.slice(2))` and `"#v" + formatVerseSelection(verses)`. Atlas's bound of `MAX_VERSE_NUMBER` is the default.
4. **Replace `ChapterText` with `BibleText`.** Install the Svelte registry item with Atlas's `#lib` aliases. The [Svelte README](../../packages/ui-svelte/README.md#alias-configuration-for-bible-atlas) covers this. Map Atlas features to props:

| Atlas feature                            | `BibleText` prop                                   |
| ---------------------------------------- | -------------------------------------------------- |
| `highlights: Map<number, VerseRange[]>`  | `highlights` (the `VerseRange` type is compatible) |
| `idPrefix` for the parallel column       | `idPrefix`                                         |
| `readerLinks.on`                         | `links`                                            |
| `localizeHref`                           | `linkHref`                                         |
| `linkTextColor` link class               | `link` snippet                                     |
| `FootnoteMarker` with a translated label | `footnoteLabel={m.bible_footnote()}`               |
| `m.bible_verseRange`                     | `verseAriaLabel`                                   |
| `m.bible_highlightMark`                  | `highlightLabel`                                   |
| `content(versionLang(version))`          | `lang` and `dir`                                   |

Expect small DOM differences. Review end-to-end tests that select by DOM:

- Verse number links are given accessible labels for single verses too ("Verse 16").
- Highlights are marked with `data-hl-ids`.
- Separator spaces come before each verse span except the first, instead of after each span. Offsets are unaffected.
- Paragraphs and headings are marked with `data-slot` and `data-marker` attributes.

After step 4, Atlas renders poetry and tables correctly if its data ever includes them.

## What not to move into Bible Core

Atlas features stay in Atlas when they depend on Atlas data, routes, translations, persistence or design. Moving them would make Bible Core harder for other applications to adopt.

## Next steps

- Decide whether bridge helpers (`verseLabel`, `verseNumbers`) belong in Bible Core. Both components and Atlas implement them. Extract them only if a second application needs them.
- Measure the bundle size of `BibleText` in Atlas before and after step 4.
