import { BOOKS, bookByOsis, bookByUsfm, CHAPTER_VERSE_COUNTS, type BibleBook } from "./books.ts";

/** Split an OSIS reference into book and optional chapter and verse strings, or null for an unknown book. Trailing parts are ignored and numeric parts are not validated. */
export function parseOsisRef(ref: string) {
  const [osis, chapter, verse] = ref.split(".");
  const book = bookByOsis(osis);

  return book ? { book, chapter, verse } : null;
}

/** Canonical OSIS chapter reference with its resolved book metadata. */
export type ChapterRef = { osis: string; chapter: number; book: BibleBook };

/**
 * Find adjacent chapters in canon array order, crossing book boundaries.
 * @param osis - Case-sensitive OSIS book abbreviation.
 * @param chapter - One-based chapter number.
 * @param canon - Ordered books; defaults to the Protestant canon.
 * @returns Neighbors, each `null` at a canon boundary; both are `null` for invalid input.
 */
export function adjacentChapters(
  osis: string,
  chapter: number,
  canon: readonly BibleBook[] = BOOKS,
): { prev: ChapterRef | null; next: ChapterRef | null } {
  const index = canon.findIndex((book) => book.osis === osis);
  const book = canon[index];

  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    return { prev: null, next: null };
  }

  const previousBook = canon[index - 1];
  const nextBook = canon[index + 1];

  return {
    prev:
      chapter > 1
        ? { osis, chapter: chapter - 1, book }
        : previousBook
          ? { osis: previousBook.osis, chapter: previousBook.chapters, book: previousBook }
          : null,
    next:
      chapter < book.chapters
        ? { osis, chapter: chapter + 1, book }
        : nextBook
          ? { osis: nextBook.osis, chapter: 1, book: nextBook }
          : null,
  };
}

/** Book part of an OSIS ref: "Ps.23.1" -> "Ps". */
export const osisBook = (osisRef: string | null | undefined): string | undefined =>
  osisRef?.split(".")[0] || undefined;

/** Chapter part of an OSIS ref: "Ps.23.1" -> "Ps.23". */
export const osisChapter = (osisRef: string): string => osisRef.split(".").slice(0, 2).join(".");

/** Join an OSIS book abbreviation and chapter number without validating either. */
export const osisChapterRef = (osis: string, chapter: number) => `${osis}.${chapter}`;

/** Result of parsing a verse range, redirect, or invalid request. */
export type PassageResult =
  | { ok: true; from: number; to: number }
  | { redirect: string }
  | { notFound: true };

/**
 * Parse a verse selection within a chapter.
 * @param versesParam - A positive verse, inclusive `from-to` range, or `undefined` for the entire chapter.
 * @param verseCount - Positive safe integer giving the chapter length.
 * @returns A selection, `notFound` for invalid input, or a canonical redirect string for a full-chapter or repeated-verse range.
 */
export function parsePassage(versesParam: string | undefined, verseCount: number): PassageResult {
  if (!Number.isSafeInteger(verseCount) || verseCount < 1) return { notFound: true };
  if (versesParam === undefined) return { ok: true, from: 1, to: verseCount };
  const match = /^([1-9]\d*)(?:-([1-9]\d*))?(?![\s\S])/.exec(versesParam);
  if (!match) return { notFound: true };
  const from = Number(match[1]);
  const to = Number(match[2] ?? match[1]);
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to < from || to > verseCount)
    return { notFound: true };
  if (match[2] && from === 1 && to === verseCount) return { redirect: "" };
  if (match[2] && from === to) return { redirect: String(from) };

  return { ok: true, from, to };
}

/** Parsed USFM reference; verseEnd is the inclusive end of a same-chapter range. */
export type UsfmRef = { book: string; chapter: number; verse?: number; verseEnd?: number };

/** Canon and verse bounds used to validate USFM references. */
export type ReferenceConfig = {
  canon: readonly BibleBook[];
  chapterVerseCounts: Readonly<Record<string, readonly number[]>>;
};
/** Validation outcome that distinguishes absent bounds from invalid references. */
export type ReferenceValidation =
  | { ok: true; reference: UsfmRef }
  | { ok: false; reason: "malformed" | "unknown-book" | "out-of-range" | "missing-bounds" };

/**
 * Validate `BOOK.chapter`, `BOOK.chapter.verse`, or an inclusive same-chapter verse range.
 * @param ref - USFM reference; book codes are case-insensitive.
 * @param config - Canon and chapter bounds; defaults to the Protestant canon and KJV verse counts.
 * @returns A normalized reference or a reason: `malformed`, `unknown-book`, `out-of-range`, or `missing-bounds`.
 */
export function validateUsfmRef(
  ref: string,
  config: ReferenceConfig = { canon: BOOKS, chapterVerseCounts: CHAPTER_VERSE_COUNTS },
): ReferenceValidation {
  const match = /^([A-Za-z0-9]+)\.([1-9]\d*)(?:\.([1-9]\d*)(?:-([1-9]\d*))?)?(?![\s\S])/.exec(ref);
  if (!match) return { ok: false, reason: "malformed" };
  const book = bookByUsfm(match[1], config.canon);
  if (!book) return { ok: false, reason: "unknown-book" };
  const chapter = Number(match[2]);
  if (!Number.isSafeInteger(chapter) || chapter > book.chapters)
    return { ok: false, reason: "out-of-range" };
  const count = config.chapterVerseCounts[book.osis]?.[chapter - 1] ?? NaN;
  if (!Number.isSafeInteger(count) || count < 1) return { ok: false, reason: "missing-bounds" };
  const verse = match[3] === undefined ? undefined : Number(match[3]);
  const verseEnd = match[4] === undefined ? undefined : Number(match[4]);
  if (verse !== undefined && (!Number.isSafeInteger(verse) || verse > count))
    return { ok: false, reason: "out-of-range" };
  if (
    verseEnd !== undefined &&
    (!Number.isSafeInteger(verseEnd) || verseEnd < verse! || verseEnd > count)
  )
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
export function parseUsfmRef(ref: string, config?: ReferenceConfig): UsfmRef | null {
  const result = validateUsfmRef(ref, config);

  return result.ok ? result.reference : null;
}

/** Format a USFM reference without changing its book code. The supplied reference is not validated. */
export function formatUsfmRef(ref: UsfmRef): string {
  return `${ref.book}.${ref.chapter}${ref.verse === undefined ? "" : `.${ref.verse}${ref.verseEnd === undefined ? "" : `-${ref.verseEnd}`}`}`;
}
