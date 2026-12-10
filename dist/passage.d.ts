/** An error locating source content that cannot be represented by an adapter. */
export declare class SourceError extends Error {
    readonly path: string;
    readonly marker?: string | undefined;
    constructor(message: string, path: string, marker?: string | undefined);
}
/** Verse number with an optional source suffix such as a or b. */
export type VerseLabel = {
    number: number;
    suffix?: string;
};
/** Verse identity preserving a source bridge's start and optional end labels. */
export type VerseIdentity = {
    start: VerseLabel;
    end?: VerseLabel;
};
/** Recursive inline containers with a caller-defined text leaf; note content stays unannotated. */
export type InlineTree<Leaf> = Leaf | {
    kind: "em";
    children: InlineTree<Leaf>[];
    marker?: string;
    attributes?: Record<string, unknown>;
} | {
    kind: "link";
    href: string;
    children: InlineTree<Leaf>[];
} | {
    kind: "wj";
    children: InlineTree<Leaf>[];
    marker?: string;
    attributes?: Record<string, unknown>;
} | {
    kind: "char";
    marker: string;
    attributes?: Record<string, unknown>;
    children: InlineTree<Leaf>[];
} | {
    kind: "break";
} | InlineNote;
interface InlineNote {
    kind: "note";
    text: string;
    caller?: string | null;
    marker?: string;
    content?: Inline[];
    attributes?: Record<string, unknown>;
}
/** Inline scripture content, including zero-width notes and source character markers. */
export type Inline = InlineTree<{
    kind: "text";
    text: string;
}>;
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
export type Block = {
    kind: "heading";
    level: number;
    text: string;
    marker?: string;
    content?: Inline[];
    attributes?: Record<string, unknown>;
} | {
    kind: "para";
    verses: VerseSegment[];
    marker?: string;
    attributes?: Record<string, unknown>;
} | {
    kind: "poetry";
    indent: 1 | 2 | 3 | 4;
    verses: VerseSegment[];
    marker?: string;
    attributes?: Record<string, unknown>;
} | {
    kind: "table";
    rows: {
        cells: TableCell[];
        marker?: string;
        attributes?: Record<string, unknown>;
    }[];
    attributes?: Record<string, unknown>;
} | {
    kind: "lineBreak";
    marker?: string;
};
/** Translation details copied from the source. Values are not checked against any registry. */
export type PassageTranslation = {
    /** Source identifier, such as `BSB`. */
    id: string;
    /** Display name. */
    name?: string;
    /** Language code as given by the source, such as ISO 639-3 `eng`. */
    language?: string;
    /** Writing direction of the text. */
    direction?: "ltr" | "rtl";
};
/** One chapter of scripture represented as ordered renderable blocks. */
export type Passage = {
    /** Book code as given by the source, usually USFM such as `JHN`. */
    book: string;
    /** One-based chapter number. */
    chapter: number;
    /** Ordered renderable blocks. */
    blocks: Block[];
    /** Translation details, when the source identifies them. */
    translation?: PassageTranslation;
    /** Source-specific data that has no typed field. */
    metadata?: Record<string, unknown>;
};
/** Inline tree with text runs split and annotated by character ranges. */
export type DecoratedInline<T> = InlineTree<{
    kind: "text";
    text: string;
    annotations: T[];
}>;
/** A verse segment decorated with its UTF-16 offset within the verse text. */
export type DecoratedVerseSegment<T> = Omit<VerseSegment, "content"> & {
    content: DecoratedInline<T>[];
    /** UTF-16 offset of this segment's first character within verseText(passage, verse). */
    offset: number;
};
export type DecoratedTableCell<T> = Omit<TableCell, "verses"> & {
    verses: DecoratedVerseSegment<T>[];
};
type DecorateBlock<B, T> = B extends {
    verses: VerseSegment[];
} ? Omit<B, "verses"> & {
    verses: DecoratedVerseSegment<T>[];
} : B extends {
    rows: (infer R)[];
} ? Omit<B, "rows"> & {
    rows: (Omit<R, "cells"> & {
        cells: DecoratedTableCell<T>[];
    })[];
} : B;
export type DecoratedBlock<T> = DecorateBlock<Block, T>;
export type DecoratedPassage<T> = Omit<Passage, "blocks"> & {
    blocks: DecoratedBlock<T>[];
};
/**
 * Split visible text at half-open UTF-16 range boundaries and retain every active annotation.
 * Notes and breaks have zero width and wrappers remain intact. Ranges are not validated.
 * @param content - Inline tree whose visible text is measured across all nodes.
 * @param ranges - Ranges and application metadata; choose boundaries that do not split graphemes.
 * @returns A new inline tree with text runs annotated by overlapping original range objects, ordered by start.
 */
export declare function decorate<T extends {
    start: number;
    end: number;
}>(content: readonly Inline[], ranges: readonly T[]): DecoratedInline<T>[];
/**
 * Concatenate text recursively, excluding notes and line breaks.
 * @param content - Inline nodes to traverse.
 * @returns The visible text without added separators.
 */
export declare function inlineText(content: readonly Inline[]): string;
/** Resolve a covered verse number to its first owning start segment in document order. Non-integers match nothing. */
export declare function resolveVerse(passage: Passage, verse: number): VerseSegment | undefined;
/**
 * Select unique verse groups in document order, including every continuation segment.
 * Coverage includes bridge ends and ignores suffixes. `validatePassage` reports overlapping
 * coverage; if a passage overlaps anyway, the first owning start is used.
 * Missing verses are omitted. Returned segments are the original passage objects.
 */
export declare function selectVerses(passage: Passage, verses: readonly number[]): VerseSegment[][];
/** Concatenate a verse's visible text in document order without separators. */
export declare function verseText(passage: Passage, verse: number): string;
/** A broken passage guarantee, located by a JSONPath-like `path` such as `$.blocks[2].verses[0]`. */
export type PassageIssue = {
    path: string;
    message: string;
};
/**
 * Check a value against the guarantees documented for `Passage`, for adapter tests and untrusted input.
 * @param passage - Value to check; it need not be typed as a passage.
 * @returns Every issue found, in document order; empty when the passage meets all guarantees.
 */
export declare function validatePassage(passage: unknown): PassageIssue[];
/** Decorate verse-relative UTF-16 ranges and record each segment's offset. Ranges are not validated or clamped. */
export declare function decoratePassage<T extends {
    start: number;
    end: number;
}>(passage: Passage, ranges: ReadonlyMap<number, readonly T[]>): DecoratedPassage<T>;
export {};
