import { BOOKS, bookByOsis, bookByUsfm, CHAPTER_VERSE_COUNTS, MAX_VERSE_NUMBER, } from "./books.js";
/** Split an OSIS reference into book and optional chapter and verse strings, or null for an unknown book. Trailing parts are ignored and numeric parts are not validated. */
export function parseOsisRef(ref) {
    const [osis, chapter, verse] = ref.split(".");
    const book = bookByOsis(osis);
    return book ? { book, chapter, verse } : null;
}
/**
 * Find adjacent chapters in canon array order, crossing book boundaries.
 * @param osis - Case-sensitive OSIS book abbreviation.
 * @param chapter - One-based chapter number.
 * @param canon - Ordered books; defaults to the Protestant canon.
 * @returns Neighbors, each `null` at a canon boundary; both are `null` for invalid input.
 */
export function adjacentChapters(osis, chapter, canon = BOOKS) {
    const index = canon.findIndex((book) => book.osis === osis);
    const book = canon[index];
    if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
        return { prev: null, next: null };
    }
    const previousBook = canon[index - 1];
    const nextBook = canon[index + 1];
    return {
        prev: chapter > 1
            ? { osis, chapter: chapter - 1, book }
            : previousBook
                ? { osis: previousBook.osis, chapter: previousBook.chapters, book: previousBook }
                : null,
        next: chapter < book.chapters
            ? { osis, chapter: chapter + 1, book }
            : nextBook
                ? { osis: nextBook.osis, chapter: 1, book: nextBook }
                : null,
    };
}
/** Book part of an OSIS ref: "Ps.23.1" -> "Ps". */
export const osisBook = (osisRef) => osisRef?.split(".")[0] || undefined;
/** Chapter part of an OSIS ref: "Ps.23.1" -> "Ps.23". */
export const osisChapter = (osisRef) => osisRef.split(".").slice(0, 2).join(".");
/** Join an OSIS book abbreviation and chapter number without validating either. */
export const osisChapterRef = (osis, chapter) => `${osis}.${chapter}`;
/**
 * Parse a verse selection within a chapter.
 * @param versesParam - A positive verse, inclusive `from-to` range, or `undefined` for the entire chapter.
 * @param verseCount - Positive safe integer giving the chapter length.
 * @returns A selection, `notFound` for invalid input, or a canonical redirect string for a full-chapter or repeated-verse range.
 */
export function parsePassage(versesParam, verseCount) {
    if (!Number.isSafeInteger(verseCount) || verseCount < 1)
        return { notFound: true };
    if (versesParam === undefined)
        return { ok: true, from: 1, to: verseCount };
    const match = /^([1-9]\d*)(?:-([1-9]\d*))?(?![\s\S])/.exec(versesParam);
    if (!match)
        return { notFound: true };
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to < from || to > verseCount)
        return { notFound: true };
    if (match[2] && from === 1 && to === verseCount)
        return { redirect: "" };
    if (match[2] && from === to)
        return { redirect: String(from) };
    return { ok: true, from, to };
}
/**
 * Parse a comma-separated list of verses and inclusive ranges, such as `1-3,5`.
 * @param selection - Positive decimal verses or `from-to` ranges joined by commas, without spaces.
 * @param verseCount - Highest allowed verse; defaults to {@link MAX_VERSE_NUMBER} so a range from a URL cannot expand without bound.
 * @returns Sorted, unique verse numbers, or `null` for malformed input, a reversed range, or a verse above `verseCount`.
 */
export function parseVerseSelection(selection, verseCount = MAX_VERSE_NUMBER) {
    if (!Number.isSafeInteger(verseCount) || verseCount < 1)
        return null;
    if (!/^[1-9]\d*(?:-[1-9]\d*)?(?:,[1-9]\d*(?:-[1-9]\d*)?)*(?![\s\S])/.test(selection))
        return null;
    const verses = new Set();
    for (const part of selection.split(",")) {
        const [from, to = from] = part.split("-").map(Number);
        if (to < from || to > verseCount)
            return null;
        for (let verse = from; verse <= to; verse++)
            verses.add(verse);
    }
    return [...verses].sort((a, b) => a - b);
}
/**
 * Format verse numbers as a compact, comma-separated list of runs: `[1, 2, 3, 5]` becomes `1-3,5`.
 * Duplicates are removed and order is ignored. Numbers are not validated.
 */
export function formatVerseSelection(verses) {
    const sorted = [...new Set(verses)].sort((a, b) => a - b);
    const runs = [];
    for (let i = 0; i < sorted.length; i++) {
        const start = sorted[i];
        let end = start;
        while (sorted[i + 1] === end + 1)
            end = sorted[++i];
        runs.push(end > start ? `${start}-${end}` : String(start));
    }
    return runs.join(",");
}
/**
 * Validate `BOOK.chapter`, `BOOK.chapter.verse`, or an inclusive same-chapter verse range.
 * @param ref - USFM reference; book codes are case-insensitive.
 * @param config - Canon and chapter bounds; defaults to the Protestant canon and KJV verse counts.
 * @returns A normalized reference or a reason: `malformed`, `unknown-book`, `out-of-range`, or `missing-bounds`.
 */
export function validateUsfmRef(ref, config = { canon: BOOKS, chapterVerseCounts: CHAPTER_VERSE_COUNTS }) {
    const match = /^([A-Za-z0-9]+)\.([1-9]\d*)(?:\.([1-9]\d*)(?:-([1-9]\d*))?)?(?![\s\S])/.exec(ref);
    if (!match)
        return { ok: false, reason: "malformed" };
    const book = bookByUsfm(match[1], config.canon);
    if (!book)
        return { ok: false, reason: "unknown-book" };
    const chapter = Number(match[2]);
    if (!Number.isSafeInteger(chapter) || chapter > book.chapters)
        return { ok: false, reason: "out-of-range" };
    const count = config.chapterVerseCounts[book.osis]?.[chapter - 1] ?? NaN;
    if (!Number.isSafeInteger(count) || count < 1)
        return { ok: false, reason: "missing-bounds" };
    const verse = match[3] === undefined ? undefined : Number(match[3]);
    const verseEnd = match[4] === undefined ? undefined : Number(match[4]);
    if (verse !== undefined && (!Number.isSafeInteger(verse) || verse > count))
        return { ok: false, reason: "out-of-range" };
    if (verseEnd !== undefined &&
        (!Number.isSafeInteger(verseEnd) || verseEnd < verse || verseEnd > count))
        return { ok: false, reason: "out-of-range" };
    return {
        ok: true,
        reference: {
            book: book.usfm,
            chapter,
            ...(verse === undefined ? {} : { verse }),
            ...(verseEnd === undefined ? {} : { verseEnd }),
        },
    };
}
/**
 * Parse and validate a USFM reference.
 * @param ref - Reference in `BOOK.chapter[.verse[-end]]` form.
 * @param config - Canon and verse bounds; defaults to the Protestant canon and KJV counts.
 * @returns The normalized reference, or `null` if validation fails. Use {@link validateUsfmRef} for the reason.
 */
export function parseUsfmRef(ref, config) {
    const result = validateUsfmRef(ref, config);
    return result.ok ? result.reference : null;
}
/** Format a USFM reference without changing its book code. The supplied reference is not validated. */
export function formatUsfmRef(ref) {
    return `${ref.book}.${ref.chapter}${ref.verse === undefined ? "" : `.${ref.verse}${ref.verseEnd === undefined ? "" : `-${ref.verseEnd}`}`}`;
}
