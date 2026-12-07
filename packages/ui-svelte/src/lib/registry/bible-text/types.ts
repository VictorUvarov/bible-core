import type {
  DecoratedInline,
  DecoratedVerseSegment,
  Inline,
} from "@bible-atlas/bible-core/passage";
import type { Snippet } from "svelte";

export type BibleHighlight = {
  id: string;
  start: number;
  end: number;
  color?: string;
  hasNote?: boolean;
};
export type BibleNote = Extract<Inline, { kind: "note" }>;
export type InlineOptions<T extends BibleHighlight> = {
  links?: boolean;
  linkHref?: (href: string) => string;
  highlightLabel?: (highlight: T) => string | undefined;
  footnoteLabel?: string;
  mark?: Snippet<[T[], Snippet]>;
  note?: Snippet<[BibleNote]>;
  link?: Snippet<[string, Snippet]>;
};
export type BibleSegment<T extends BibleHighlight> = DecoratedVerseSegment<T>;
export type BibleInline<T extends BibleHighlight> = Inline | DecoratedInline<T>;
