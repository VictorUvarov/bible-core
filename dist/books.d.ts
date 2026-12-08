/** Metadata for a book in a canon, including its position and chapter count. */
export type BibleBook = {
    /** Position in the canon, starting at 1. */
    order: number;
    /** USFM book code, such as `JHN`. */
    usfm: string;
    /** Case-sensitive OSIS abbreviation, such as `John`. */
    osis: string;
    /** Display name. */
    name: string;
    /** URL-friendly book identifier. */
    slug: string;
    /** Number of chapters. */
    chapters: number;
};
/** The 66-book Protestant canon in order. Treat this shared array and its entries as read-only; default lookup indexes do not track mutations. */
export declare const BOOKS: BibleBook[];
/** True for Matthew through Revelation (canonical order 40 and up). */
export declare const isNewTestament: (book: BibleBook) => boolean;
/** Look up a USFM code case-insensitively; return undefined for an unknown code. */
export declare const bookByUsfm: (usfm: string, canon?: readonly BibleBook[]) => BibleBook | undefined;
/** Look up a case-sensitive OSIS abbreviation; return undefined if it is unknown. */
export declare const bookByOsis: (osis: string, canon?: readonly BibleBook[]) => BibleBook | undefined;
/** Look up a URL slug case-insensitively; return undefined if it is unknown. */
export declare const bookBySlug: (slug: string, canon?: readonly BibleBook[]) => BibleBook | undefined;
/** Largest verse number in the default KJV chapter bounds (Psalm 119). */
export declare const MAX_VERSE_NUMBER = 176;
/**
 * Resolve a USFM code, OSIS abbreviation, name or slug, ignoring case, whitespace and hyphens.
 * @param raw - Identifier to look up.
 * @param canon - Books to search; defaults to {@link BOOKS}.
 * @returns The matching book, or `undefined`.
 * @throws {Error} If distinct books in a custom canon have colliding normalized identifiers.
 */
export declare function resolveBook(raw: string, canon?: readonly BibleBook[]): BibleBook | undefined;
/** Per-chapter verse counts in the default KJV versification, keyed by OSIS book. */
export { CHAPTER_VERSE_COUNTS } from "./chapterVerseCounts.js";
