## MODIFIED Requirements

### Requirement: Text offset invariant

For every verse span, the non-empty text nodes inside it, excluding the verse-number link, footnote markers and presentation spaces (`[data-bible-space]`), SHALL concatenate to exactly the visible text of that segment. Concatenating every span of a verse in document order SHALL equal Bible Core's `verseText` for that verse. Highlights, links, words of Jesus, footnotes and presentation spaces SHALL NOT add or remove characters.

#### Scenario: Decorated verse

- **WHEN** a verse with a link, a footnote, words of Jesus and two overlapping highlights is rendered
- **THEN** the text collected from its spans equals `verseText(passage, verse)`

#### Scenario: Presentation space

- **WHEN** a verse containing a `space` inline is rendered
- **THEN** a `[data-bible-space]` element containing one space is present, and the collected text still equals `verseText(passage, verse)`
