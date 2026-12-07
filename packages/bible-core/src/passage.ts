/** An error locating source content that cannot be represented by an adapter. */
export class SourceError extends Error {
  constructor(
    message: string,
    public readonly path: string,
    public readonly marker?: string,
  ) {
    super(`${message} at ${path}${marker === undefined ? "" : ` (${marker})`}`);
    this.name = "SourceError";
  }
}

/** Verse number with an optional source suffix such as a or b. */
export type VerseLabel = { number: number; suffix?: string };
/** Verse identity preserving a source bridge's start and optional end labels. */
export type VerseIdentity = { start: VerseLabel; end?: VerseLabel };
/** Recursive inline containers with a caller-defined text leaf; note content stays unannotated. */
export type InlineTree<Leaf> =
  | Leaf
  | {
      kind: "em";
      children: InlineTree<Leaf>[];
      marker?: string;
      attributes?: Record<string, unknown>;
    }
  | { kind: "link"; href: string; children: InlineTree<Leaf>[] }
  | {
      kind: "wj";
      children: InlineTree<Leaf>[];
      marker?: string;
      attributes?: Record<string, unknown>;
    }
  | {
      kind: "char";
      marker: string;
      attributes?: Record<string, unknown>;
      children: InlineTree<Leaf>[];
    }
  | { kind: "break" }
  | InlineNote;

interface InlineNote {
  kind: "note";
  text: string;
  caller?: string | null;
  marker?: string;
  content?: Inline[];
  attributes?: Record<string, unknown>;
}

/** Inline scripture content, including zero-width notes and source character markers. */
export type Inline = InlineTree<{ kind: "text"; text: string }>;

/** Verse content within one block; only its first block segment has start=true. */
export type VerseSegment = {
  /** Start verse number, including for a bridge. */
  verse: number;
  /** Original verse labels, when available. */
  identity?: VerseIdentity;
  /** Whether this is the first segment of the verse. */
  start: boolean;
  /** Ordered inline content in this segment. */
  content: Inline[];
};
/** A table cell containing verse segments and optional source layout metadata. */
export type TableCell = {
  marker: string;
  verses: VerseSegment[];
  align?: string;
  colspan?: number;
  attributes?: Record<string, unknown>;
};
/** Ordered passage block such as a paragraph, heading, poetry line, table, or break. */
export type Block =
  | {
      kind: "heading";
      level: number;
      text: string;
      marker?: string;
      content?: Inline[];
      attributes?: Record<string, unknown>;
    }
  | { kind: "para"; verses: VerseSegment[]; marker?: string; attributes?: Record<string, unknown> }
  | {
      kind: "poetry";
      indent: 1 | 2 | 3 | 4;
      verses: VerseSegment[];
      marker?: string;
      attributes?: Record<string, unknown>;
    }
  | {
      kind: "table";
      rows: { cells: TableCell[]; marker?: string; attributes?: Record<string, unknown> }[];
      attributes?: Record<string, unknown>;
    }
  | { kind: "lineBreak"; marker?: string };
/** One chapter of scripture represented as ordered renderable blocks. */
export type Passage = {
  book: string;
  chapter: number;
  blocks: Block[];
  metadata?: Record<string, unknown>;
};

/** Inline tree with text runs split and annotated by character ranges. */
export type DecoratedInline<T> = InlineTree<{ kind: "text"; text: string; annotations: T[] }>;

/** A verse segment decorated with its UTF-16 offset within the verse text. */
export type DecoratedVerseSegment<T> = Omit<VerseSegment, "content"> & {
  content: DecoratedInline<T>[];
  /** UTF-16 offset of this segment's first character within verseText(passage, verse). */
  offset: number;
};
export type DecoratedTableCell<T> = Omit<TableCell, "verses"> & {
  verses: DecoratedVerseSegment<T>[];
};
type DecorateBlock<B, T> = B extends { verses: VerseSegment[] }
  ? Omit<B, "verses"> & { verses: DecoratedVerseSegment<T>[] }
  : B extends { rows: (infer R)[] }
    ? Omit<B, "rows"> & {
        rows: (Omit<R, "cells"> & { cells: DecoratedTableCell<T>[] })[];
      }
    : B;
export type DecoratedBlock<T> = DecorateBlock<Block, T>;
export type DecoratedPassage<T> = Omit<Passage, "blocks"> & { blocks: DecoratedBlock<T>[] };

/**
 * Split visible text at half-open UTF-16 range boundaries and retain every active annotation.
 * Notes and breaks have zero width and wrappers remain intact. Ranges are not validated.
 * @param content - Inline tree whose visible text is measured across all nodes.
 * @param ranges - Ranges and application metadata; choose boundaries that do not split graphemes.
 * @returns A new inline tree with text runs annotated by overlapping original range objects, ordered by start.
 */
export function decorate<T extends { start: number; end: number }>(
  content: readonly Inline[],
  ranges: readonly T[],
): DecoratedInline<T>[] {
  return decorateAt(content, ranges, 0);
}

function decorateAt<T extends { start: number; end: number }>(
  content: readonly Inline[],
  ranges: readonly T[],
  base: number,
): DecoratedInline<T>[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  let offset = base;

  function visit(nodes: readonly Inline[]): DecoratedInline<T>[] {
    return nodes.flatMap((node): DecoratedInline<T>[] => {
      if (node.kind === "note" || node.kind === "break") return [node];
      if (node.kind !== "text") return [{ ...node, children: visit(node.children) }];
      const start = offset;
      const end = (offset += node.text.length);
      const bounds = new Set([start, end]);

      for (const range of sorted) {
        if (range.start > start && range.start < end) bounds.add(range.start);
        if (range.end > start && range.end < end) bounds.add(range.end);
      }

      const points = [...bounds].sort((a, b) => a - b);

      return points.slice(0, -1).map((at, i) => ({
        kind: "text",
        text: node.text.slice(at - start, points[i + 1] - start),
        annotations: sorted.filter((range) => range.start <= at && range.end > at),
      }));
    });
  }

  return visit(content);
}

/**
 * Concatenate text recursively, excluding notes and line breaks.
 * @param content - Inline nodes to traverse.
 * @returns The visible text without added separators.
 */
export function inlineText(content: readonly Inline[]): string {
  return content
    .map((node) => {
      if (node.kind === "note" || node.kind === "break") return "";
      if (node.kind === "text") return node.text;

      return inlineText(node.children);
    })
    .join("");
}

function segments(block: Block): readonly VerseSegment[] {
  if (block.kind === "para" || block.kind === "poetry") return block.verses;
  if (block.kind === "table")
    return block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.verses));

  return [];
}

/** Concatenate a verse's visible text in document order without separators. */
export function verseText(passage: Passage, verse: number): string {
  return passage.blocks
    .flatMap(segments)
    .filter((segment) => segment.verse === verse)
    .map((segment) => inlineText(segment.content))
    .join("");
}

/** Decorate verse-relative UTF-16 ranges and record each segment's offset. Ranges are not validated or clamped. */
export function decoratePassage<T extends { start: number; end: number }>(
  passage: Passage,
  ranges: ReadonlyMap<number, readonly T[]>,
): DecoratedPassage<T> {
  const offsets = new Map<number, number>();

  function decorateSegment(segment: VerseSegment): DecoratedVerseSegment<T> {
    const offset = offsets.get(segment.verse) ?? 0;
    const end = offset + inlineText(segment.content).length;

    const matching = (ranges.get(segment.verse) ?? []).filter(
      (range) => range.start < end && range.end > offset,
    );

    offsets.set(segment.verse, end);

    return { ...segment, offset, content: decorateAt(segment.content, matching, offset) };
  }

  return {
    ...passage,
    blocks: passage.blocks.map((block): DecoratedBlock<T> => {
      if (block.kind === "para" || block.kind === "poetry") {
        return { ...block, verses: block.verses.map(decorateSegment) };
      }

      if (block.kind === "table") {
        return {
          ...block,
          rows: block.rows.map((row) => ({
            ...row,
            cells: row.cells.map((cell) => ({ ...cell, verses: cell.verses.map(decorateSegment) })),
          })),
        };
      }

      return block;
    }),
  };
}
