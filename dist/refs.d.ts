import { type BibleBook } from "./books.js";
/** Split an OSIS reference into book and optional chapter and verse strings, or null for an unknown book. Trailing parts are ignored and numeric parts are not validated. */
export declare function parseOsisRef(ref: string): {
    book: BibleBook;
    chapter: string;
    verse: string;
} | null;
/** Canonical OSIS chapter reference with its resolved book metadata. */
export type ChapterRef = {
    osis: string;
    chapter: number;
    book: BibleBook;
};
/**
 * Find adjacent chapters in canon array order, crossing book boundaries.
 * @param osis - Case-sensitive OSIS book abbreviation.
 * @param chapter - One-based chapter number.
 * @param canon - Ordered books; defaults to the Protestant canon.
 * @returns Neighbors, each `null` at a canon boundary; both are `null` for invalid input.
 */
export declare function adjacentChapters(osis: string, chapter: number, canon?: readonly BibleBook[]): {
    prev: ChapterRef | null;
    next: ChapterRef | null;
};
/** Book part of an OSIS ref: "Ps.23.1" -> "Ps". */
export declare const osisBook: (osisRef: string | null | undefined) => string | undefined;
/** Chapter part of an OSIS ref: "Ps.23.1" -> "Ps.23". */
export declare const osisChapter: (osisRef: string) => string;
/** Join an OSIS book abbreviation and chapter number without validating either. */
export declare const osisChapterRef: (osis: string, chapter: number) => string;
/** Result of parsing a verse range, redirect, or invalid request. */
export type PassageResult = {
    ok: true;
    from: number;
    to: number;
} | {
    redirect: string;
} | {
    notFound: true;
};
/**
 * Parse a verse selection within a chapter.
 * @param versesParam - A positive verse, inclusive `from-to` range, or `undefined` for the entire chapter.
 * @param verseCount - Positive safe integer giving the chapter length.
 * @returns A selection, `notFound` for invalid input, or a canonical redirect string for a full-chapter or repeated-verse range.
 */
export declare function parsePassage(versesParam: string | undefined, verseCount: number): PassageResult;
/**
 * Parse a comma-separated list of verses and inclusive ranges, such as `1-3,5`.
 * @param selection - Positive decimal verses or `from-to` ranges joined by commas, without spaces.
 * @param verseCount - Highest allowed verse; defaults to {@link MAX_VERSE_NUMBER} so a range from a URL cannot expand without bound.
 * @returns Sorted, unique verse numbers, or `null` for malformed input, a reversed range, or a verse above `verseCount`.
 */
export declare function parseVerseSelection(selection: string, verseCount?: number): number[] | null;
/**
 * Format verse numbers as a compact, comma-separated list of runs: `[1, 2, 3, 5]` becomes `1-3,5`.
 * Duplicates are removed and order is ignored. Numbers are not validated.
 */
export declare function formatVerseSelection(verses: readonly number[]): string;
/** Parsed USFM reference; verseEnd is the inclusive end of a same-chapter range. */
export type UsfmRef = {
    book: string;
    chapter: number;
    verse?: number;
    verseEnd?: number;
};
/** Canon and verse bounds used to validate USFM references. */
export type ReferenceConfig = {
    canon: readonly BibleBook[];
    chapterVerseCounts: Readonly<Record<string, readonly number[]>>;
};
/** Validation outcome that distinguishes absent bounds from invalid references. */
export type ReferenceValidation = {
    ok: true;
    reference: UsfmRef;
} | {
    ok: false;
    reason: "malformed" | "unknown-book" | "out-of-range" | "missing-bounds";
};
/**
 * Validate `BOOK.chapter`, `BOOK.chapter.verse`, or an inclusive same-chapter verse range.
 * @param ref - USFM reference; book codes are case-insensitive.
 * @param config - Canon and chapter bounds; defaults to the Protestant canon and KJV verse counts.
 * @returns A normalized reference or a reason: `malformed`, `unknown-book`, `out-of-range`, or `missing-bounds`.
 */
export declare function validateUsfmRef(ref: string, config?: ReferenceConfig): ReferenceValidation;
/**
 * Parse and validate a USFM reference.
 * @param ref - Reference in `BOOK.chapter[.verse[-end]]` form.
 * @param config - Canon and verse bounds; defaults to the Protestant canon and KJV counts.
 * @returns The normalized reference, or `null` if validation fails. Use {@link validateUsfmRef} for the reason.
 */
export declare function parseUsfmRef(ref: string, config?: ReferenceConfig): UsfmRef | null;
/** Format a USFM reference without changing its book code. The supplied reference is not validated. */
export declare function formatUsfmRef(ref: UsfmRef): string;
