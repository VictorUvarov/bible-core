import { decoratePassage } from "@bible-atlas/bible-core/passage";
import { Fragment, type CSSProperties, type MouseEvent } from "react";
import { BibleInlines } from "./inlines.tsx";
import type {
  BibleHighlight,
  BibleInline,
  BibleSegment,
  BibleTextProps,
  InlineOptions,
} from "./types.ts";

function lastVerse(segment: BibleSegment): number {
  return Math.max(segment.verse, segment.identity?.end?.number ?? segment.verse);
}

function isBridge(segment: BibleSegment): boolean {
  return lastVerse(segment) > segment.verse;
}

function coveredVerses(segment: BibleSegment): string {
  return Array.from(
    { length: lastVerse(segment) - segment.verse + 1 },
    (_, verseIndex) => segment.verse + verseIndex,
  ).join(" ");
}

export function BibleText<T extends BibleHighlight = BibleHighlight>({
  passage,
  highlights = new Map(),
  idPrefix = "v",
  verseHref = (verse) => `#v${verse}`,
  verseLabel = (segment) =>
    isBridge(segment) ? `${segment.verse}-${lastVerse(segment)}` : String(segment.verse),
  verseAriaLabel = (label, segment) => (isBridge(segment) ? `Verses ${label}` : `Verse ${label}`),
  links,
  linkHref,
  highlightLabel,
  footnoteLabel,
  wordsOfJesusClassName,
  renderMark,
  renderNote,
  renderLink,
  renderHeading,
  segmentProps,
  renderVerseNumber,
  onVerseClick,
  onClick,
  lang,
  dir = passage.translation?.direction,
  className,
  ...rest
}: BibleTextProps<T>) {
  const decorated = decoratePassage(passage, highlights);
  const noteCounts = new Map<number, number>();

  function noteIds(verse: number, content: readonly BibleInline<T>[]) {
    const start = noteCounts.get(verse) ?? 0;

    function count(nodes: readonly BibleInline<T>[]): number {
      return nodes.reduce(
        (total, node) =>
          total +
          (node.kind === "note"
            ? 1 + (node.content ? count(node.content) : 0)
            : "children" in node
              ? count(node.children)
              : 0),
        0,
      );
    }

    noteCounts.set(verse, start + count(content));

    return (index: number) => `${idPrefix}${verse}-n${start + index}`;
  }

  const inlineOptions = {
    links,
    linkHref,
    highlightLabel,
    footnoteLabel,
    wordsOfJesusClassName,
    renderMark,
    renderNote,
    renderLink,
  } satisfies InlineOptions<T>;

  const segmentTargets = new Map<string, BibleSegment<T>>();

  function handleClick(event: MouseEvent<HTMLElement>) {
    onClick?.(event);
    if (!onVerseClick || event.defaultPrevented) return;
    const target = event.target as Element;
    const element = target.nodeType === 1 ? target : target.parentElement;
    if (!element || element.closest("[data-bible-note], a, [data-verse-number]")) return;
    const span = element.closest("[data-verse]");
    if (!span || span.closest("article") !== event.currentTarget) return;

    const segment = segmentTargets.get(
      `${span.getAttribute("data-verse")}:${span.getAttribute("data-offset")}`,
    );

    if (!segment) return;

    const verses = Array.from(
      { length: lastVerse(segment) - segment.verse + 1 },
      (_, index) => segment.verse + index,
    );

    onVerseClick({ verse: segment.verse, verses, segment }, event);
  }

  function verses(segments: readonly BibleSegment<T>[]) {
    return segments.map((segment, index) => {
      const label = verseLabel(segment);
      const extra = segmentProps?.(segment);
      segmentTargets.set(`${segment.verse}:${segment.offset}`, segment);

      return (
        <Fragment key={`${segment.verse}:${segment.offset}`}>
          {index > 0 ? " " : null}
          <span
            {...extra}
            id={segment.start ? `${idPrefix}${segment.verse}` : undefined}
            data-verse={segment.verse}
            data-verses={coveredVerses(segment)}
            data-offset={segment.offset}
            className={["bible-segment", extra?.className].filter(Boolean).join(" ")}
            style={{ scrollMarginTop: "6rem", ...extra?.style }}
          >
            {segment.start ? (
              renderVerseNumber ? (
                <span data-verse-number="">{renderVerseNumber(segment, label)}</span>
              ) : (
                <a
                  href={verseHref(segment.verse)}
                  data-verse-number=""
                  aria-label={verseAriaLabel(label, segment)}
                  className="bible-verse-number"
                >
                  {label}
                </a>
              )
            ) : null}
            <BibleInlines
              content={segment.content}
              noteId={noteIds(segment.verse, segment.content)}
              {...inlineOptions}
            />
          </span>
        </Fragment>
      );
    });
  }

  return (
    <article
      data-slot="bible-text"
      className={["bible-text", className].filter(Boolean).join(" ")}
      lang={lang}
      dir={dir}
      {...rest}
      onClick={onVerseClick || onClick ? handleClick : undefined}
    >
      {decorated.blocks.map((block, index) => {
        switch (block.kind) {
          case "heading": {
            const Heading = block.level <= 1 ? "h2" : "h3";

            return renderHeading ? (
              <Fragment key={index}>{renderHeading(block)}</Fragment>
            ) : (
              <Heading
                key={index}
                lang={lang}
                dir={dir}
                data-slot="bible-heading"
                data-level={block.level}
                data-marker={block.marker}
                className="bible-heading"
              >
                {block.content ? (
                  <BibleInlines
                    content={block.content}
                    noteId={noteIds(-index - 1, block.content)}
                    {...inlineOptions}
                  />
                ) : (
                  block.text
                )}
              </Heading>
            );
          }

          case "para":
            return (
              <p
                key={index}
                lang={lang}
                dir={dir}
                data-slot="bible-paragraph"
                data-marker={block.marker}
              >
                {verses(block.verses)}
              </p>
            );
          case "poetry":
            return (
              <p
                key={index}
                lang={lang}
                dir={dir}
                data-slot="bible-poetry"
                data-poetry=""
                data-indent={block.indent}
                data-marker={block.marker}
                className="bible-poetry"
                style={{ "--bible-poetry-level": block.indent } as CSSProperties}
              >
                {verses(block.verses)}
              </p>
            );
          case "lineBreak":
            return <br key={index} />;
          case "table":
            return (
              <table key={index} lang={lang} dir={dir} data-slot="bible-table">
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.cells.map((cell, cellIndex) => (
                        <td key={cellIndex} colSpan={cell.colspan}>
                          {verses(cell.verses)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
        }
      })}
    </article>
  );
}
