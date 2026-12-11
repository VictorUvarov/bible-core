import type {
  Block,
  DecoratedInline,
  DecoratedVerseSegment,
  Inline,
  Passage,
} from "@bible-atlas/bible-core/passage";
import type { ComponentPropsWithoutRef, CSSProperties, MouseEvent, ReactNode } from "react";

/** Host annotations use verse-relative, half-open UTF-16 offsets. */
export type BibleHighlight = {
  id: string;
  start: number;
  end: number;
  color?: string;
  hasNote?: boolean;
};

export type BibleNote = Extract<Inline, { kind: "note" }>;
export type BibleHeading = Extract<Block, { kind: "heading" }>;
export type BibleSegment<T extends BibleHighlight = BibleHighlight> = DecoratedVerseSegment<T>;
export type BibleInline<T extends BibleHighlight = BibleHighlight> = Inline | DecoratedInline<T>;
export type InlineOptions<T extends BibleHighlight = BibleHighlight> = {
  links?: boolean;
  linkHref?: (href: string) => string;
  highlightLabel?: (highlight: T) => string | undefined;
  footnoteLabel?: string;
  /** Replace the default words-of-Jesus classes (bible-wj wj). */
  wordsOfJesusClassName?: string;
  renderMark?: (annotations: T[], children: ReactNode) => ReactNode;
  renderNote?: (note: BibleNote) => ReactNode;
  renderLink?: (href: string, children: ReactNode) => ReactNode;
};

export type BibleInlinesProps<T extends BibleHighlight = BibleHighlight> = InlineOptions<T> & {
  content: readonly BibleInline<T>[];
  /** Carry words-of-Jesus styling into a standalone inline tree. */
  red?: boolean;
  /** Deterministic note IDs; standalone trees default to v0-nN. */
  noteId?: (index: number) => string;
};

export type BibleVerseTarget<T extends BibleHighlight = BibleHighlight> = {
  verse: number;
  verses: readonly number[];
  segment: BibleSegment<T>;
};

export type BibleSegmentProps = Omit<ComponentPropsWithoutRef<"span">, "style"> & {
  style?: CSSProperties;
  [attribute: `data-${string}`]: unknown;
};

export type BibleTextProps<T extends BibleHighlight = BibleHighlight> =
  ComponentPropsWithoutRef<"article"> &
    InlineOptions<T> & {
      passage: Passage;
      highlights?: ReadonlyMap<number, readonly T[]>;
      idPrefix?: string;
      verseHref?: (verse: number) => string;
      verseLabel?: (segment: BibleSegment<T>) => string;
      verseAriaLabel?: (label: string, segment: BibleSegment<T>) => string | undefined;
      segmentProps?: (segment: BibleSegment<T>) => BibleSegmentProps;
      renderVerseNumber?: (segment: BibleSegment<T>, label: string) => ReactNode;
      onVerseClick?: (target: BibleVerseTarget<T>, event: MouseEvent<HTMLElement>) => void;
      renderHeading?: (block: BibleHeading) => ReactNode;
    };
