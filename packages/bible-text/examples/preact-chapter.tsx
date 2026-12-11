import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { verseText } from "@bible-atlas/bible-core/passage";
import { BibleText, type BibleHighlight, type BibleVerseTarget } from "@bible-atlas/bible-text";

// The adapter accepts a standard Free Use Bible chapter response.
export function PreactChapter({
  chapter,
  onVerseClick,
}: {
  chapter: unknown;
  onVerseClick: (target: BibleVerseTarget) => void;
}) {
  const passage = fromFreeUseBible(chapter, undefined, { noteSpacing: "presentation" });
  const text = verseText(passage, 16);
  const start = text.indexOf("Son");

  const highlights = new Map<number, BibleHighlight[]>(
    start < 0 ? [] : [[16, [{ id: "son", start, end: start + 3 }]]],
  );

  return (
    <BibleText
      passage={passage}
      highlights={highlights}
      renderNote={(note) => (
        <button type="button" title={note.text}>
          Footnote
        </button>
      )}
      onVerseClick={(target) => onVerseClick(target)}
    />
  );
}
