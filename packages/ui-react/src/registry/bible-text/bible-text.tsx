import { decoratePassage } from "@bible-atlas/bible-core/passage";
import { Fragment } from "react";
import { cn } from "@/lib/utils";
import { BibleInlines } from "./bible-inlines";
import type { BibleHighlight, BibleSegment, BibleTextProps, InlineOptions } from "./types";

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
  renderMark,
  renderNote,
  renderLink,
  renderHeading,
  lang,
  dir = passage.translation?.direction,
  className,
  ...rest
}: BibleTextProps<T>) {
  const decorated = decoratePassage(passage, highlights);

  const inlineOptions = {
    links,
    linkHref,
    highlightLabel,
    footnoteLabel,
    renderMark,
    renderNote,
    renderLink,
  } satisfies InlineOptions<T>;

  function verses(segments: readonly BibleSegment<T>[]) {
    return segments.map((segment, index) => {
      const label = verseLabel(segment);

      return (
        <Fragment key={`${segment.verse}:${segment.offset}`}>
          {index > 0 ? " " : null}
          <span
            id={segment.start ? `${idPrefix}${segment.verse}` : undefined}
            data-verse={segment.verse}
            data-verses={coveredVerses(segment)}
            data-offset={segment.offset}
            className="scroll-mt-24"
          >
            {segment.start ? (
              <a
                href={verseHref(segment.verse)}
                data-verse-number=""
                aria-label={verseAriaLabel(label, segment)}
                className="text-[color-mix(in_oklch,var(--secondary)_90%,black)] hover:text-primary dark:text-secondary me-1 align-super text-xs no-underline select-none"
              >
                {label}
              </a>
            ) : null}
            <BibleInlines content={segment.content} {...inlineOptions} />
          </span>
        </Fragment>
      );
    });
  }

  return (
    <article
      data-slot="bible-text"
      className={cn("space-y-4 text-lg leading-relaxed", className)}
      lang={lang}
      dir={dir}
      {...rest}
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
                className="text-muted-foreground text-base font-semibold tracking-wide"
              >
                {block.content ? (
                  <BibleInlines content={block.content} {...inlineOptions} />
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
                style={{ paddingInlineStart: `${block.indent}em` }}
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
