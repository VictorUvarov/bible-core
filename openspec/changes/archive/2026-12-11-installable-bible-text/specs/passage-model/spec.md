## ADDED Requirements

### Requirement: Presentation space inline

The passage model SHALL include a zero-width `space` inline that renderers display as one space but that is not part of verse text. Bible Core's visible-text, verse-text and decoration functions SHALL treat it like a note: it contributes no characters, is never split or annotated, and does not shift UTF-16 offsets. The guarantee checker SHALL accept it. Passages that contain no `space` inlines SHALL keep their existing text and offsets.

#### Scenario: Offsets around a space

- **WHEN** a verse's content is `only`, a note, a `space` and `Son`
- **THEN** its verse text is `onlySon`, and a range covering offsets 4–7 decorates `Son`

#### Scenario: Checker accepts space

- **WHEN** a passage containing `space` inlines in verses and headings is checked
- **THEN** no issue is reported for them

#### Scenario: Passages without spaces

- **WHEN** a passage without `space` inlines is decorated
- **THEN** segment offsets and decorated text are identical to the previous behavior
