// USFM: uppercase book code (JHN, MRK).
// OSIS: book abbreviation (John, Mark).
// name: English title (Genesis).
// slug: lowercase URL segment derived from the name (1-samuel).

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

/**
 * order · usfm · osis · name · chapterCount
 */
const BOOK_TABLE: Omit<BibleBook, "slug">[] = [
  { order: 1, usfm: "GEN", osis: "Gen", name: "Genesis", chapters: 50 },
  { order: 2, usfm: "EXO", osis: "Exod", name: "Exodus", chapters: 40 },
  { order: 3, usfm: "LEV", osis: "Lev", name: "Leviticus", chapters: 27 },
  { order: 4, usfm: "NUM", osis: "Num", name: "Numbers", chapters: 36 },
  { order: 5, usfm: "DEU", osis: "Deut", name: "Deuteronomy", chapters: 34 },
  { order: 6, usfm: "JOS", osis: "Josh", name: "Joshua", chapters: 24 },
  { order: 7, usfm: "JDG", osis: "Judg", name: "Judges", chapters: 21 },
  { order: 8, usfm: "RUT", osis: "Ruth", name: "Ruth", chapters: 4 },
  { order: 9, usfm: "1SA", osis: "1Sam", name: "1 Samuel", chapters: 31 },
  { order: 10, usfm: "2SA", osis: "2Sam", name: "2 Samuel", chapters: 24 },
  { order: 11, usfm: "1KI", osis: "1Kgs", name: "1 Kings", chapters: 22 },
  { order: 12, usfm: "2KI", osis: "2Kgs", name: "2 Kings", chapters: 25 },
  { order: 13, usfm: "1CH", osis: "1Chr", name: "1 Chronicles", chapters: 29 },
  { order: 14, usfm: "2CH", osis: "2Chr", name: "2 Chronicles", chapters: 36 },
  { order: 15, usfm: "EZR", osis: "Ezra", name: "Ezra", chapters: 10 },
  { order: 16, usfm: "NEH", osis: "Neh", name: "Nehemiah", chapters: 13 },
  { order: 17, usfm: "EST", osis: "Esth", name: "Esther", chapters: 10 },
  { order: 18, usfm: "JOB", osis: "Job", name: "Job", chapters: 42 },
  { order: 19, usfm: "PSA", osis: "Ps", name: "Psalms", chapters: 150 },
  { order: 20, usfm: "PRO", osis: "Prov", name: "Proverbs", chapters: 31 },
  { order: 21, usfm: "ECC", osis: "Eccl", name: "Ecclesiastes", chapters: 12 },
  { order: 22, usfm: "SNG", osis: "Song", name: "Song of Solomon", chapters: 8 },
  { order: 23, usfm: "ISA", osis: "Isa", name: "Isaiah", chapters: 66 },
  { order: 24, usfm: "JER", osis: "Jer", name: "Jeremiah", chapters: 52 },
  { order: 25, usfm: "LAM", osis: "Lam", name: "Lamentations", chapters: 5 },
  { order: 26, usfm: "EZK", osis: "Ezek", name: "Ezekiel", chapters: 48 },
  { order: 27, usfm: "DAN", osis: "Dan", name: "Daniel", chapters: 12 },
  { order: 28, usfm: "HOS", osis: "Hos", name: "Hosea", chapters: 14 },
  { order: 29, usfm: "JOL", osis: "Joel", name: "Joel", chapters: 3 },
  { order: 30, usfm: "AMO", osis: "Amos", name: "Amos", chapters: 9 },
  { order: 31, usfm: "OBA", osis: "Obad", name: "Obadiah", chapters: 1 },
  { order: 32, usfm: "JON", osis: "Jonah", name: "Jonah", chapters: 4 },
  { order: 33, usfm: "MIC", osis: "Mic", name: "Micah", chapters: 7 },
  { order: 34, usfm: "NAM", osis: "Nah", name: "Nahum", chapters: 3 },
  { order: 35, usfm: "HAB", osis: "Hab", name: "Habakkuk", chapters: 3 },
  { order: 36, usfm: "ZEP", osis: "Zeph", name: "Zephaniah", chapters: 3 },
  { order: 37, usfm: "HAG", osis: "Hag", name: "Haggai", chapters: 2 },
  { order: 38, usfm: "ZEC", osis: "Zech", name: "Zechariah", chapters: 14 },
  { order: 39, usfm: "MAL", osis: "Mal", name: "Malachi", chapters: 4 },
  { order: 40, usfm: "MAT", osis: "Matt", name: "Matthew", chapters: 28 },
  { order: 41, usfm: "MRK", osis: "Mark", name: "Mark", chapters: 16 },
  { order: 42, usfm: "LUK", osis: "Luke", name: "Luke", chapters: 24 },
  { order: 43, usfm: "JHN", osis: "John", name: "John", chapters: 21 },
  { order: 44, usfm: "ACT", osis: "Acts", name: "Acts", chapters: 28 },
  { order: 45, usfm: "ROM", osis: "Rom", name: "Romans", chapters: 16 },
  { order: 46, usfm: "1CO", osis: "1Cor", name: "1 Corinthians", chapters: 16 },
  { order: 47, usfm: "2CO", osis: "2Cor", name: "2 Corinthians", chapters: 13 },
  { order: 48, usfm: "GAL", osis: "Gal", name: "Galatians", chapters: 6 },
  { order: 49, usfm: "EPH", osis: "Eph", name: "Ephesians", chapters: 6 },
  { order: 50, usfm: "PHP", osis: "Phil", name: "Philippians", chapters: 4 },
  { order: 51, usfm: "COL", osis: "Col", name: "Colossians", chapters: 4 },
  { order: 52, usfm: "1TH", osis: "1Thess", name: "1 Thessalonians", chapters: 5 },
  { order: 53, usfm: "2TH", osis: "2Thess", name: "2 Thessalonians", chapters: 3 },
  { order: 54, usfm: "1TI", osis: "1Tim", name: "1 Timothy", chapters: 6 },
  { order: 55, usfm: "2TI", osis: "2Tim", name: "2 Timothy", chapters: 4 },
  { order: 56, usfm: "TIT", osis: "Titus", name: "Titus", chapters: 3 },
  { order: 57, usfm: "PHM", osis: "Phlm", name: "Philemon", chapters: 1 },
  { order: 58, usfm: "HEB", osis: "Heb", name: "Hebrews", chapters: 13 },
  { order: 59, usfm: "JAS", osis: "Jas", name: "James", chapters: 5 },
  { order: 60, usfm: "1PE", osis: "1Pet", name: "1 Peter", chapters: 5 },
  { order: 61, usfm: "2PE", osis: "2Pet", name: "2 Peter", chapters: 3 },
  { order: 62, usfm: "1JN", osis: "1John", name: "1 John", chapters: 5 },
  { order: 63, usfm: "2JN", osis: "2John", name: "2 John", chapters: 1 },
  { order: 64, usfm: "3JN", osis: "3John", name: "3 John", chapters: 1 },
  { order: 65, usfm: "JUD", osis: "Jude", name: "Jude", chapters: 1 },
  { order: 66, usfm: "REV", osis: "Rev", name: "Revelation", chapters: 22 },
];

/** The 66-book Protestant canon in order. Treat this shared array and its entries as read-only; default lookup indexes do not track mutations. */
export const BOOKS: BibleBook[] = BOOK_TABLE.map((b) => ({
  ...b,
  slug: b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
}));

type BookIndex = {
  books: { book: BibleBook; usfm: string; osis: string; slug: string }[];
  usfm: Map<string, BibleBook>;
  osis: Map<string, BibleBook>;
  slug: Map<string, BibleBook>;
};
const indexes = new WeakMap<readonly BibleBook[], BookIndex>();

function indexFor(canon: readonly BibleBook[]): BookIndex {
  let index = indexes.get(canon);

  if (
    !index ||
    (canon !== BOOKS &&
      (index.books.length !== canon.length ||
        index.books.some(
          ({ book, usfm, osis, slug }, i) =>
            canon[i] !== book || book.usfm !== usfm || book.osis !== osis || book.slug !== slug,
        )))
  ) {
    index = {
      books: canon.map((book) => ({ book, usfm: book.usfm, osis: book.osis, slug: book.slug })),
      usfm: new Map(),
      osis: new Map(),
      slug: new Map(),
    };

    for (const book of canon) {
      const usfm = book.usfm.toUpperCase();
      const slug = book.slug.toLowerCase();
      if (!index.usfm.has(usfm)) index.usfm.set(usfm, book);
      if (!index.osis.has(book.osis)) index.osis.set(book.osis, book);
      if (!index.slug.has(slug)) index.slug.set(slug, book);
    }

    indexes.set(canon, index);
  }

  return index;
}

// Keep the default maps fixed, while custom canons retain live lookup behavior.
indexFor(BOOKS);

/** True for Matthew through Revelation (canonical order 40 and up). */
export const isNewTestament = (book: BibleBook): boolean => book.order >= 40;

/** Look up a USFM code case-insensitively; return undefined for an unknown code. */
export const bookByUsfm = (
  usfm: string,
  canon: readonly BibleBook[] = BOOKS,
): BibleBook | undefined => indexFor(canon).usfm.get(usfm.toUpperCase());
/** Look up a case-sensitive OSIS abbreviation; return undefined if it is unknown. */
export const bookByOsis = (
  osis: string,
  canon: readonly BibleBook[] = BOOKS,
): BibleBook | undefined => indexFor(canon).osis.get(osis);
/** Look up a URL slug case-insensitively; return undefined if it is unknown. */
export const bookBySlug = (
  slug: string,
  canon: readonly BibleBook[] = BOOKS,
): BibleBook | undefined => indexFor(canon).slug.get(slug.toLowerCase());

/** Largest verse number in the default KJV chapter bounds (Psalm 119). */
export const MAX_VERSE_NUMBER = 176;

const bookKey = (raw: string) => raw.toLowerCase().replace(/[\s-]/g, "");

function buildBookIndex(canon: readonly BibleBook[]): Map<string, BibleBook> {
  const booksByKey = new Map<string, BibleBook>();

  for (const book of canon) {
    for (const raw of [
      book.usfm,
      book.osis,
      book.name,
      book.slug,
      ...(book.usfm === "PSA" ? ["Psalm"] : []),
    ]) {
      const key = bookKey(raw);
      const previous = booksByKey.get(key);
      if (previous && previous !== book) throw new Error(`Book key collision: ${raw}`);
      booksByKey.set(key, book);
    }
  }

  return booksByKey;
}

const booksByKey = buildBookIndex(BOOKS);

/**
 * Resolve a USFM code, OSIS abbreviation, name or slug, ignoring case, whitespace and hyphens.
 * @param raw - Identifier to look up.
 * @param canon - Books to search; defaults to {@link BOOKS}.
 * @returns The matching book, or `undefined`.
 * @throws {Error} If distinct books in a custom canon have colliding normalized identifiers.
 */
export function resolveBook(
  raw: string,
  canon: readonly BibleBook[] = BOOKS,
): BibleBook | undefined {
  return (canon === BOOKS ? booksByKey : buildBookIndex(canon)).get(bookKey(raw));
}

/** Per-chapter verse counts in the default KJV versification, keyed by OSIS book. */
export { CHAPTER_VERSE_COUNTS } from "./chapterVerseCounts.ts";
