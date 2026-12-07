import { describe, it, expect } from "vite-plus/test";
import { BOOKS, bookBySlug } from "./books.ts";
import {
  adjacentChapters,
  formatUsfmRef,
  formatVerseSelection,
  parsePassage,
  parseUsfmRef,
  parseVerseSelection,
} from "./refs.ts";

describe("adjacentChapters", () => {
  it.each([
    ["John", 3, { osis: "John", chapter: 2 }, { osis: "John", chapter: 4 }],
    ["Gen", 1, null, { osis: "Gen", chapter: 2 }],
    ["Gen", 50, { osis: "Gen", chapter: 49 }, { osis: "Exod", chapter: 1 }],
    ["Exod", 1, { osis: "Gen", chapter: 50 }, { osis: "Exod", chapter: 2 }],
    ["3John", 1, { osis: "2John", chapter: 1 }, { osis: "Jude", chapter: 1 }],
    ["Jude", 1, { osis: "3John", chapter: 1 }, { osis: "Rev", chapter: 1 }],
    ["Rev", 1, { osis: "Jude", chapter: 1 }, { osis: "Rev", chapter: 2 }],
    ["Rev", 22, { osis: "Rev", chapter: 21 }, null],
  ])("finds neighbors for %s %i", (osis, chapter, prev, next) => {
    const result = adjacentChapters(osis, chapter);

    const ref = (value: typeof result.prev) =>
      value && { osis: value.osis, chapter: value.chapter };

    expect({ prev: ref(result.prev), next: ref(result.next) }).toEqual({ prev, next });
  });

  it("walks all 1,189 chapters in seeded sortId order", () => {
    const chapters = BOOKS.flatMap((book) =>
      Array.from({ length: book.chapters }, (_, i) => ({
        osis: book.osis,
        chapter: i + 1,
        sortId: book.order * 1000 + i + 1,
      })),
    ).sort((a, b) => a.sortId - b.sortId);

    expect(chapters).toHaveLength(1189);

    const ref = (value: { osis: string; chapter: number } | null | undefined) =>
      value ? { osis: value.osis, chapter: value.chapter } : null;

    let current = ref(chapters[0]);

    for (const [i, chapter] of chapters.entries()) {
      expect(ref(current)).toEqual(ref(chapter));
      const neighbors = adjacentChapters(current!.osis, current!.chapter);

      expect({ prev: ref(neighbors.prev), next: ref(neighbors.next) }).toEqual({
        prev: ref(chapters[i - 1]),
        next: ref(chapters[i + 1]),
      });

      current = neighbors.next;
    }

    expect(current).toBeNull();
  });

  it.each([
    ["Unknown", 1],
    ["Gen", 0],
    ["Gen", 51],
    ["Gen", 1.5],
    ["Gen", NaN],
  ])("has no neighbors for invalid chapter %s %s", (osis, chapter) => {
    expect(adjacentChapters(osis, chapter)).toEqual({ prev: null, next: null });
  });
});

describe("parsePassage", () => {
  it.each([
    [undefined, 36, { ok: true, from: 1, to: 36 }],
    ["16", 36, { ok: true, from: 16, to: 16 }],
    ["1-21", 36, { ok: true, from: 1, to: 21 }],
    ["1-36", 36, { redirect: "" }],
    ["16-16", 36, { redirect: "16" }],
    ["40", 36, { notFound: true }],
    ["21-1", 36, { notFound: true }],
    ["1-40", 36, { notFound: true }],
    ["0", 36, { notFound: true }],
    ["0-2", 36, { notFound: true }],
    ["-1", 36, { notFound: true }],
    ["01", 36, { notFound: true }],
    ["1-02", 36, { notFound: true }],
    ["1.5", 36, { notFound: true }],
    ["1e1", 36, { notFound: true }],
    [" 16", 36, { notFound: true }],
    ["16\n", 36, { notFound: true }],
    ["", 36, { notFound: true }],
    ["abc", 36, { notFound: true }],
    ["1-2-3", 36, { notFound: true }],
    ["3:16-4:2", 36, { notFound: true }],
    ["16/4/2", 36, { notFound: true }],
    ["9007199254740993", 36, { notFound: true }],
    [undefined, 0, { notFound: true }],
    [undefined, NaN, { notFound: true }],
    [undefined, 1.5, { notFound: true }],
    ["1-1", 1, { redirect: "" }],
    ["1", 1, { ok: true, from: 1, to: 1 }],
  ])("parses %s with chapter length %s", (param, count, expected) => {
    expect(parsePassage(param, count)).toEqual(expected);
  });

  // Book and chapter validation belongs to the route, before verse parsing.
  it.each(["/api/guide/notabook/1", "/api/guide/john/22"])(
    "rejects %s using book metadata",
    (path) => {
      const [, , , slug, chapter] = path.split("/");
      const book = bookBySlug(slug);
      expect(book && Number(chapter) >= 1 && Number(chapter) <= book.chapters).toBeFalsy();
    },
  );
});

describe("USFM references", () => {
  it("parses and formats chapter, verse and range references", () => {
    expect(formatUsfmRef(parseUsfmRef("jhn.3.16-18")!)).toBe("JHN.3.16-18");
    expect(parseUsfmRef("JHN.3")).toEqual({ book: "JHN", chapter: 3 });
    expect(parseUsfmRef("JHN.3.16")).toEqual({ book: "JHN", chapter: 3, verse: 16 });
  });

  it.each([
    "JHN.22.1",
    "JHN.3.37",
    "JHN.3.18-16",
    "XYZ.1",
    "JHN.0",
    "JHN.3.0",
    "JHN.3.1-37",
    "JHN.3.16\n",
    "JHN.3.16\r",
    "JHN.3.16\r\n",
    "JHN.3.16\u2028",
    "JHN.3.16\u2029",
  ])("rejects %s", (ref) => {
    expect(parseUsfmRef(ref)).toBeNull();
  });
});

it("uses a caller's canon and reports missing verse bounds", async () => {
  const { BOOKS, resolveBook } = await import("./books.ts");
  const { validateUsfmRef } = await import("./refs.ts");

  const extra = {
    order: 67,
    usfm: "XTR",
    osis: "Extra",
    name: "Extra Book",
    slug: "extra-book",
    chapters: 2,
  };

  const canon = [extra, BOOKS[0]];
  const config = { canon, chapterVerseCounts: { Extra: [3] } };
  expect(resolveBook("extra-book", canon)).toEqual(extra);
  expect(adjacentChapters("Extra", 2, canon).next?.osis).toBe("Gen");
  expect(parseUsfmRef("xtr.1.3", config)).toEqual({ book: "XTR", chapter: 1, verse: 3 });
  expect(validateUsfmRef("XTR.1.0", config)).toEqual({ ok: false, reason: "malformed" });
  expect(validateUsfmRef("XTR.1.4", config)).toEqual({ ok: false, reason: "out-of-range" });
  expect(validateUsfmRef("XTR.2.1", config)).toEqual({ ok: false, reason: "missing-bounds" });
  expect(formatUsfmRef({ book: "Custom", chapter: 1 })).toBe("Custom.1");
});

describe("verse selections", () => {
  it.each([
    ["4", [4]],
    ["4-6", [4, 5, 6]],
    ["1-3,5", [1, 2, 3, 5]],
    ["5,1-2,2", [1, 2, 5]],
    ["3-5,1,4", [1, 3, 4, 5]],
  ])("parses %s", (selection, verses) => {
    expect(parseVerseSelection(selection)).toEqual(verses);
  });

  it.each(["", "0", "01", "3-2", "5-3", "1,,2", "1,", "1 - 2", "1 - 3", "1;2", "a", "177"])(
    "rejects %j",
    (selection) => {
      expect(parseVerseSelection(selection)).toBeNull();
    },
  );

  it("bounds selections by the supplied verse count", () => {
    expect(parseVerseSelection("1-31", 31)).toHaveLength(31);
    expect(parseVerseSelection("1-32", 31)).toBeNull();
    expect(parseVerseSelection("1-40", 31)).toBeNull();
    expect(parseVerseSelection("1", 0)).toBeNull();
  });

  it("formats sorted, unique runs", () => {
    expect(formatVerseSelection([5, 1, 2, 3, 3])).toBe("1-3,5");
    expect(formatVerseSelection([7])).toBe("7");
    expect(formatVerseSelection([])).toBe("");
  });

  it("round-trips a formatted selection", () => {
    const verses = [8, 1, 2, 4, 6, 7, 8, 2];
    expect(parseVerseSelection(formatVerseSelection(verses))).toEqual([1, 2, 4, 6, 7, 8]);
  });
});
