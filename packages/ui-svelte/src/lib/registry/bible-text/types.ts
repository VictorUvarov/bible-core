import type {
  Block,
  DecoratedInline,
  DecoratedVerseSegment,
  Inline,
  Passage,
} from "@bible-atlas/bible-core/passage";
import type { Snippet } from "svelte";
import type { HTMLAttributes } from "svelte/elements";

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
export type MarkSnippet<T extends BibleHighlight = BibleHighlight> = Snippet<[T[], Snippet]>;
export type NoteSnippet = Snippet<[BibleNote]>;
/** Receives the transformed href and the link's inline content. */
export type LinkSnippet = Snippet<[string, Snippet]>;
export type HeadingSnippet = Snippet<[BibleHeading]>;

export type InlineOptions<T extends BibleHighlight = BibleHighlight> = {
  links?: boolean;
  linkHref?: (href: string) => string;
  highlightLabel?: (highlight: T) => string | undefined;
  footnoteLabel?: string;
  mark?: MarkSnippet<T>;
  note?: NoteSnippet;
  link?: LinkSnippet;
};

export type BibleInlinesProps<T extends BibleHighlight = BibleHighlight> = InlineOptions<T> & {
  content: readonly BibleInline<T>[];
  /** Carry words-of-Jesus styling into a standalone inline tree. */
  red?: boolean;
};

/** Note content is unannotated; custom note renderers are not forwarded recursively. */
export type BibleFootnoteProps = {
  note: BibleNote;
  label?: string;
  options?: Pick<InlineOptions, "links" | "linkHref" | "link" | "footnoteLabel">;
};
export type BibleTextProps<T extends BibleHighlight = BibleHighlight> =
  HTMLAttributes<HTMLElement> &
    InlineOptions<T> & {
      passage: Passage;
      highlights?: ReadonlyMap<number, readonly T[]>;
      idPrefix?: string;
      verseHref?: (verse: number) => string;
      verseLabel?: (segment: BibleSegment<T>) => string;
      verseAriaLabel?: (label: string, segment: BibleSegment<T>) => string | undefined;
      heading?: HeadingSnippet;
    };
