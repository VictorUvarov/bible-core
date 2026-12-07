## ADDED Requirements

### Requirement: Interactive text and footnote stability

A reactive change to link rendering SHALL retain the identity of unaffected verse, highlight and footnote trigger nodes and preserve exact visible verse text and UTF-16 offsets. The link element itself may change when its element type changes. A footnote SHALL open and close by pointer and keyboard with its content outside the verse and without changing measured verse text.

#### Scenario: Toggle links on mounted decorated text

- **WHEN** links are toggled off and on in a mounted verse containing words of Jesus, a highlight and a footnote
- **THEN** unaffected verse, mark and trigger nodes remain identical and the collected text and offsets are unchanged after each toggle

#### Scenario: Keyboard-accessible portaled note

- **WHEN** a focused footnote trigger is activated by keyboard and the popover is dismissed with Escape
- **THEN** the note opens outside the verse and closes, focus returns to the trigger, and verse text and offsets remain unchanged
