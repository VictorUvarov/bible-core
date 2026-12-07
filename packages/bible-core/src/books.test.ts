import { describe, it, expect } from "vite-plus/test";
import {
  BOOKS,
  bookByUsfm,
  bookByOsis,
  bookBySlug,
  resolveBook,
  isNewTestament,
  CHAPTER_VERSE_COUNTS,
} from "./books.ts";

describe("BOOKS table", () => {
  it("has all 66 books in canonical order", () => {
    expect(BOOKS).toHaveLength(66);
    expect(BOOKS.map((b) => b.order)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1));
  });

  it("has unique USFM and OSIS codes", () => {
    expect(new Set(BOOKS.map((b) => b.usfm)).size).toBe(66);
    expect(new Set(BOOKS.map((b) => b.osis)).size).toBe(66);
  });

  it("derives a unique, URL-safe slug for every book", () => {
    expect(new Set(BOOKS.map((b) => b.slug)).size).toBe(66);
    for (const b of BOOKS) expect(b.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("slugs the awkward names the way a reader would type them", () => {
    expect(bookByOsis("Hos")?.slug).toBe("hosea");
    expect(bookByOsis("1Sam")?.slug).toBe("1-samuel");
    expect(bookByOsis("Song")?.slug).toBe("song-of-solomon");
    expect(bookByOsis("Ps")?.slug).toBe("psalms");
  });

  it("round-trips slug -> book, case-insensitively", () => {
    for (const b of BOOKS) expect(bookBySlug(b.slug)?.usfm).toBe(b.usfm);
    expect(bookBySlug("1-SAMUEL")?.osis).toBe("1Sam");
    expect(bookBySlug("nope")).toBeUndefined();
  });

  it("round-trips USFM <-> OSIS for every book", () => {
    for (const b of BOOKS) {
      expect(bookByUsfm(b.usfm)?.osis).toBe(b.osis);
      expect(bookByOsis(b.osis)?.usfm).toBe(b.usfm);
    }
  });

  it("matches bible.com codes for the sample books", () => {
    expect(bookByOsis("John")?.usfm).toBe("JHN");
    expect(bookByOsis("Mark")?.usfm).toBe("MRK");
    expect(bookByOsis("Gen")?.usfm).toBe("GEN");
  });

  it("looks up USFM case-insensitively", () => {
    expect(bookByUsfm("jhn")?.osis).toBe("John");
  });
});

describe("canonical lookups", () => {
  it("resolves any book identifier and testament", () => {
    for (const name of ["JHN", "jhn", "John", "john"]) expect(resolveBook(name)?.usfm).toBe("JHN");
    expect(resolveBook("1-samuel")?.usfm).toBe("1SA");
    expect(resolveBook("unknown")).toBeUndefined();
    expect(isNewTestament(resolveBook("Matthew")!)).toBe(true);
    expect(isNewTestament(resolveBook("Malachi")!)).toBe(false);
    expect(CHAPTER_VERSE_COUNTS.Ps[118]).toBe(176);
  });
});

it("keeps identifier case rules and first matches in a caller-supplied canon", () => {
  const first = { ...BOOKS[0], usfm: "xtr", osis: "Extra", slug: "Extra-Book" };
  const second = { ...first, name: "Second" };
  const canon = [first, second];
  expect(bookByUsfm("XTR", canon)).toBe(first);
  expect(bookByOsis("Extra", canon)).toBe(first);
  expect(bookByOsis("extra", canon)).toBeUndefined();
  expect(bookBySlug("EXTRA-BOOK", canon)).toBe(first);
  expect(bookByUsfm("GEN", canon)).toBeUndefined();
});

it("refreshes a custom canon index after its entries or identifiers change", () => {
  const canon = [{ ...BOOKS[0] }];
  expect(bookByUsfm("GEN", canon)).toBe(canon[0]);
  canon[0].usfm = "XTR";
  canon[0].osis = "Extra";
  canon[0].slug = "extra-book";
  expect(bookByUsfm("GEN", canon)).toBeUndefined();
  expect(bookByUsfm("xtr", canon)).toBe(canon[0]);
  expect(bookByOsis("Gen", canon)).toBeUndefined();
  expect(bookByOsis("Extra", canon)).toBe(canon[0]);
  expect(bookBySlug("genesis", canon)).toBeUndefined();
  expect(bookBySlug("extra-book", canon)).toBe(canon[0]);
  canon.unshift({ ...canon[0], name: "First match" });
  expect(bookByUsfm("XTR", canon)).toBe(canon[0]);
  canon.reverse();
  expect(bookByUsfm("XTR", canon)).toBe(canon[0]);
});
