// Adapter conformance: every adapter is held to the same Passage guarantees, using real
// provider data where its license allows. Add a new adapter by adding an entry to ADAPTERS.
import { describe, expect, it } from "vite-plus/test";
import { bookByUsfm } from "../books.ts";
import { formatUsfmRef, validateUsfmRef, type ReferenceConfig } from "../refs.ts";
import {
  SourceError,
  validatePassage,
  verseText,
  type Inline,
  type Passage,
  type PassageIssue,
  type PassageTranslation,
} from "../index.ts";
import { fromFreeUseBible } from "./freeUseBible.ts";
import { fromUsj, type UsjNode } from "./usj.ts";
import bsbJohn3 from "./__fixtures__/free-use-bible/bsb-jhn-3.json";
import bsbPsalm23 from "./__fixtures__/free-use-bible/bsb-psa-23.json";
import bsbLuke2 from "./__fixtures__/free-use-bible/bsb-luk-2.json";
import vdvPsalm23 from "./__fixtures__/free-use-bible/arb-vdv-psa-23.json";
import bsbJohn3Simple from "./__fixtures__/free-use-bible/bsb-jhn-3.simple.json";
import bsbPsalm23Simple from "./__fixtures__/free-use-bible/bsb-psa-23.simple.json";
import bsbLuke2Simple from "./__fixtures__/free-use-bible/bsb-luk-2.simple.json";
import vdvPsalm23Simple from "./__fixtures__/free-use-bible/arb-vdv-psa-23.simple.json";
import tamilGenesis1 from "./__fixtures__/free-use-bible/tam-irv-gen-1.json";
import tamilGenesis1Simple from "./__fixtures__/free-use-bible/tam-irv-gen-1.simple.json";
import ukrainianGenesis25 from "./__fixtures__/free-use-bible/ukr-pan-gen-25.json";
import ukrainianGenesis25Simple from "./__fixtures__/free-use-bible/ukr-pan-gen-25.simple.json";
import usjPsalm23 from "./__fixtures__/psalm23.json";
import usjLuke2 from "./__fixtures__/luke2.json";
import usjJohn14 from "./__fixtures__/john14.json";

type FixtureNumbering =
  | { kind: "canonical"; config: ReferenceConfig }
  | { kind: "source"; expectedVerses: readonly number[] };

const fixtureCanon = (fixture: Fixture) =>
  fixture.numbering?.kind === "canonical" ? fixture.numbering.config.canon : undefined;

const verse = (n: number, start = true) => ({ verse: n, start, content: [] });

type Fixture = {
  name: string;
  input: unknown;
  /** An independent plain-text rendition of the same chapter from the provider, if it has one. */
  oracle?: unknown;
  book: string;
  chapter: number;
  /** Block and inline kinds the source contains, so their loss is detected. */
  kinds: string[];
  direction?: "ltr" | "rtl";
  /** Omit for default KJV bounds. Source expectations must be declared independently. */
  numbering?: FixtureNumbering;
};

type Adapter = {
  name: string;
  textNormalization: string;
  convert: (input: unknown) => Passage;
  /** Visible text of each verse, read independently of the adapter. */
  sourceVerses: (fixture: Fixture) => Map<number, string>;
  /** Number of footnote references in the source. */
  sourceNotes: (input: unknown) => number;
  fixtures: Fixture[];
  /** Well-formed JSON that the adapter must reject with a SourceError. */
  invalid: [string, unknown][];
};

type FubPart = string | { text?: string; noteId?: number };
type FubItem = { type: string; number?: number; content?: FubPart[] };
const fubItems = (input: unknown) => (input as { chapter: { content: FubItem[] } }).chapter.content;

function usjWalk(input: unknown, visit: (node: UsjNode | string, verse: number) => void): void {
  let verse = 0;

  function walk(nodes: readonly (UsjNode | string)[]): void {
    for (const node of nodes) {
      if (typeof node !== "string" && node.type === "verse" && node.number !== undefined)
        verse = Number.parseInt(String(node.number), 10);
      visit(node, verse);
      if (typeof node !== "string" && node.type !== "note") walk(node.content ?? []);
    }
  }

  walk((input as UsjNode).content ?? []);
}

// Synthetic schema examples use invented text, not a Bible translation.
const sourceNumberingFixture: Fixture = {
  name: "Synthetic source numbering (verse zero)",
  input: {
    translation: { id: "synthetic" },
    book: { id: "PSA" },
    chapter: {
      number: 1,
      footnotes: [],
      content: [
        { type: "verse", number: 0, content: ["Source title"] },
        { type: "verse", number: 1, content: ["Source body"] },
      ],
    },
  },
  oracle: {
    chapter: {
      content: [
        { type: "verse", number: 0, text: "Source title" },
        { type: "verse", number: 1, text: "Source body" },
      ],
    },
  },
  book: "PSA",
  chapter: 1,
  kinds: ["para"],
  numbering: { kind: "source", expectedVerses: [0, 1] },
};

const customReferenceConfig: ReferenceConfig = {
  canon: [{ order: 1, usfm: "XTR", osis: "Extra", name: "Extra", slug: "extra", chapters: 1 }],
  chapterVerseCounts: { Extra: [2] },
};

const customCanonFixture: Fixture = {
  name: "Synthetic custom canon and bounds",
  input: {
    translation: { id: "synthetic" },
    book: { id: "XTR" },
    chapter: {
      number: 1,
      footnotes: [],
      content: [{ type: "verse", number: 2, content: ["Custom body"] }],
    },
  },
  oracle: { chapter: { content: [{ type: "verse", number: 2, text: "Custom body" }] } },
  book: "XTR",
  chapter: 1,
  kinds: ["para"],
  numbering: { kind: "canonical", config: customReferenceConfig },
};

const ADAPTERS: Adapter[] = [
  {
    name: "Free Use Bible",
    textNormalization: "provider oracle newlines removed; actual text unchanged",
    convert: (input) => fromFreeUseBible(input),
    // The API's own simple format is the oracle. Its newlines mark line and paragraph breaks,
    // which a passage expresses as blocks instead of text.
    sourceVerses: ({ oracle }) =>
      new Map(
        (
          oracle as { chapter: { content: { type: string; number: number; text: string }[] } }
        ).chapter.content
          .filter((item) => item.type === "verse")
          .map((item) => [item.number, item.text.replaceAll("\n", "")]),
      ),
    sourceNotes: (input) =>
      fubItems(input)
        .flatMap((item) => item.content ?? [])
        .filter((part) => typeof part === "object" && "noteId" in part).length,
    fixtures: [
      {
        name: "Tamil IRV Genesis 1 (multilingual note boundary)",
        input: tamilGenesis1,
        oracle: tamilGenesis1Simple,
        book: "GEN",
        chapter: 1,
        kinds: ["para", "note"],
        direction: "ltr",
      },
      {
        name: "Ukrainian Kulish Genesis 25 (note before punctuation)",
        input: ukrainianGenesis25,
        oracle: ukrainianGenesis25Simple,
        book: "GEN",
        chapter: 25,
        kinds: ["para", "note"],
        direction: "ltr",
      },
      sourceNumberingFixture,
      customCanonFixture,
      {
        name: "BSB John 3 (prose, headings, words of Jesus)",
        input: bsbJohn3,
        oracle: bsbJohn3Simple,
        book: "JHN",
        chapter: 3,
        kinds: ["heading", "para", "lineBreak", "note", "wj"],
        direction: "ltr",
      },
      {
        name: "BSB Psalm 23 (poetry, descriptive title)",
        input: bsbPsalm23,
        oracle: bsbPsalm23Simple,
        book: "PSA",
        chapter: 23,
        kinds: ["heading", "para", "poetry", "note", "char"],
        direction: "ltr",
      },
      {
        name: "BSB Luke 2 (prose with embedded poetry)",
        input: bsbLuke2,
        oracle: bsbLuke2Simple,
        book: "LUK",
        chapter: 2,
        kinds: ["heading", "para", "poetry", "note"],
        direction: "ltr",
      },
      {
        name: "Arabic Van Dyck Psalm 23 (right-to-left)",
        input: vdvPsalm23,
        oracle: vdvPsalm23Simple,
        book: "PSA",
        chapter: 23,
        kinds: ["heading", "para", "lineBreak"],
        direction: "rtl",
      },
    ],
    invalid: [
      ["a non-object", "chapter"],
      ["an error body", { error: "Not found" }],
      ["a missing chapter", { translation: {}, book: { id: "JHN" } }],
      [
        "an unknown content type",
        {
          translation: {},
          book: { id: "JHN" },
          chapter: { number: 1, footnotes: [], content: [{ type: "table" }] },
        },
      ],
      [
        "a non-numeric verse",
        {
          translation: {},
          book: { id: "JHN" },
          chapter: {
            number: 1,
            footnotes: [],
            content: [{ type: "verse", number: "1", content: [] }],
          },
        },
      ],
      [
        "a repeated verse number",
        {
          translation: {},
          book: { id: "JHN" },
          chapter: {
            number: 1,
            footnotes: [],
            content: [
              { type: "verse", number: 1, content: [] },
              { type: "verse", number: 1, content: [] },
            ],
          },
        },
      ],
      ["an empty book id", { translation: {}, book: { id: "" }, chapter: { number: 1 } }],
      [
        "an empty translation id",
        { translation: { id: "" }, book: { id: "JHN" }, chapter: { number: 1 } },
      ],
    ],
  },
  {
    name: "USJ",
    textNormalization: "none",
    convert: fromUsj,
    sourceVerses({ input }) {
      const verses = new Map<number, string>();

      usjWalk(input, (node, verse) => {
        if (typeof node === "string" && verse > 0)
          verses.set(verse, (verses.get(verse) ?? "") + node);
      });

      return verses;
    },
    sourceNotes(input) {
      let count = 0;

      usjWalk(input, (node) => {
        if (typeof node !== "string" && node.type === "note") count++;
      });

      return count;
    },
    fixtures: [
      {
        name: "Psalm 23 excerpt (poetry, descriptive title)",
        input: usjPsalm23,
        book: "PSA",
        chapter: 23,
        kinds: ["heading", "poetry"],
      },
      {
        name: "Luke 2 excerpt (headings, notes)",
        input: usjLuke2,
        book: "LUK",
        chapter: 2,
        kinds: ["heading", "para", "note"],
      },
      {
        name: "John 14 excerpt (words of Jesus)",
        input: usjJohn14,
        book: "JHN",
        chapter: 14,
        kinds: ["para", "wj"],
      },
    ],
    invalid: [
      ["a non-object", "chapter"],
      ["an error body", { error: "Not found" }],
      ["a document without a chapter", { type: "USJ", content: [{ type: "book", code: "JHN" }] }],
      [
        "an unknown paragraph marker",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1" },
            { type: "para", marker: "zz", content: [] },
          ],
        },
      ],
      [
        "an invalid verse label",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1" },
            { type: "para", marker: "p", content: [{ type: "verse", number: "x" }] },
          ],
        },
      ],
      [
        "a repeated verse label",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1" },
            {
              type: "para",
              marker: "p",
              content: [
                { type: "verse", number: "1" },
                { type: "verse", number: "1" },
              ],
            },
          ],
        },
      ],
      [
        "overlapping verse coverage",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1" },
            {
              type: "para",
              marker: "p",
              content: [
                { type: "verse", number: "1-2" },
                { type: "verse", number: "2" },
              ],
            },
          ],
        },
      ],
      [
        "a repeated verse label in another case",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1" },
            {
              type: "para",
              marker: "p",
              content: [
                { type: "verse", number: "2a" },
                { type: "verse", number: "2A" },
              ],
            },
          ],
        },
      ],
      [
        "chapter marker children",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1", content: ["x"] },
            { type: "para", marker: "p", content: [{ type: "verse", number: "1" }, "text"] },
          ],
        },
      ],
      [
        "verse marker children",
        {
          type: "USJ",
          content: [
            { type: "book", code: "JHN" },
            { type: "chapter", number: "1" },
            {
              type: "para",
              marker: "p",
              content: [{ type: "verse", number: "1", content: ["x"] }],
            },
          ],
        },
      ],
    ],
  },
];

/** Kinds of every block and inline node in the passage. */
function kindsOf(passage: Passage): { kinds: Set<string>; notes: number } {
  const kinds = new Set<string>();
  let notes = 0;

  function inlines(nodes: readonly Inline[]): void {
    for (const node of nodes) {
      kinds.add(node.kind);
      if (node.kind === "note") {
        notes++;
        inlines(node.content ?? []);
      } else if ("children" in node) inlines(node.children);
    }
  }

  for (const block of passage.blocks) {
    kinds.add(block.kind);
    if (block.kind === "heading") inlines(block.content ?? []);
    if (block.kind === "para" || block.kind === "poetry")
      for (const segment of block.verses) inlines(segment.content);
    if (block.kind === "table")
      for (const row of block.rows)
        for (const cell of row.cells) for (const segment of cell.verses) inlines(segment.content);
  }

  return { kinds, notes };
}

function verseNumbers(passage: Passage): number[] {
  return passage.blocks
    .flatMap((block) =>
      block.kind === "para" || block.kind === "poetry"
        ? block.verses
        : block.kind === "table"
          ? block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.verses))
          : [],
    )
    .filter((segment) => segment.start)
    .map((segment) => segment.verse);
}

/** Numbering policy is checked separately from Passage structure and the text oracle. */
function numberingProblems(passage: Passage, numbering?: FixtureNumbering): string[] {
  const verses = verseNumbers(passage);

  if (numbering?.kind === "source") {
    return verses.length === numbering.expectedVerses.length &&
      verses.every((verse, i) => verse === numbering.expectedVerses[i])
      ? []
      : [
          `expected source verses ${JSON.stringify(numbering.expectedVerses)}, got ${JSON.stringify(verses)}`,
        ];
  }

  return verses.flatMap((verse) => {
    const ref = formatUsfmRef({ book: passage.book, chapter: passage.chapter, verse });
    const result = validateUsfmRef(ref, numbering?.config);

    return result.ok ? [] : [`${ref}: ${result.reason}`];
  });
}

describe.each(ADAPTERS)("$name adapter conformance", (adapter) => {
  describe.each(adapter.fixtures)("$name", (fixture) => {
    // Convert inside each test so a failure names the fixture instead of aborting the file.
    const convert = () => adapter.convert(structuredClone(fixture.input));

    it("meets every Passage guarantee", () => {
      expect(validatePassage(convert())).toEqual([]);
    });

    it("identifies the book and chapter", () => {
      const passage = convert();
      expect(passage.book).toBe(fixture.book);

      expect(bookByUsfm(passage.book, fixtureCanon(fixture))).toBeDefined();

      expect(passage.chapter).toBe(fixture.chapter);
    });

    it("satisfies its declared numbering policy or default KJV bounds", () => {
      expect(numberingProblems(convert(), fixture.numbering)).toEqual([]);
    });

    it(`matches every verse against its oracle (normalization: ${adapter.textNormalization})`, () => {
      const passage = convert();
      const source = adapter.sourceVerses(fixture);
      expect(source.size).toBeGreaterThan(0);
      expect(new Set(verseNumbers(passage))).toEqual(new Set(source.keys()));
      for (const [verse, text] of source) expect(verseText(passage, verse)).toBe(text);
    });

    it("preserves paragraphs, poetry, headings and inline structure", () => {
      const passage = convert();
      const { kinds } = kindsOf(passage);
      for (const kind of fixture.kinds) expect(kinds, kind).toContain(kind);
    });

    it("keeps every footnote reference", () => {
      const passage = convert();
      expect(kindsOf(passage).notes).toBe(adapter.sourceNotes(fixture.input));
    });

    it("reports the text direction when the source supplies it", () => {
      const passage = convert();
      expect(passage.translation?.direction).toBe(fixture.direction);
    });

    it("does not mutate its input", () => {
      const input = structuredClone(fixture.input);
      adapter.convert(input);
      expect(input).toEqual(fixture.input);
    });
  });

  it.each(adapter.invalid)("rejects %s with a located SourceError", (_, input) => {
    try {
      adapter.convert(input);
    } catch (error) {
      expect(error).toBeInstanceOf(SourceError);
      expect((error as SourceError).path).toMatch(/^\$/);

      return;
    }

    throw new Error("expected a SourceError");
  });
});

describe("fixture numbering policy", () => {
  const passage = (verses: number[], book = "PSA", chapter = 1): Passage => ({
    book,
    chapter,
    blocks: [
      {
        kind: "para",
        verses: verses.map((n) => verse(n)),
      },
    ],
  });

  it.each([{ verses: [0, 2] }, { verses: [0] }, { verses: [0, 1, 2] }, { verses: [1, 0] }])(
    "rejects unexpected, missing or reordered source numbers: $verses",
    ({ verses }) => {
      const output = passage(verses);

      expect(validatePassage(output)).toEqual([]);

      expect(numberingProblems(output, sourceNumberingFixture.numbering)).toEqual([
        `expected source verses [0,1], got ${JSON.stringify(verses)}`,
      ]);
    },
  );

  it("keeps structural validation independent of explicit source numbering", () => {
    const output = passage([0, 1]);
    output.blocks.push({ kind: "heading", level: -1, text: "Invalid level" });

    expect(numberingProblems(output, sourceNumberingFixture.numbering)).toEqual([]);

    expect(validatePassage(output)).toEqual([
      { path: "$.blocks[1].level", message: "Expected a nonnegative integer" },
    ]);
  });

  it("rejects references outside the custom canon and bounds", () => {
    expect(
      numberingProblems(fromFreeUseBible(customCanonFixture.input), customCanonFixture.numbering),
    ).toEqual([]);

    for (const [output, expected] of [
      [passage([3], "XTR"), ["XTR.1.3: out-of-range"]],
      [passage([1], "XTR", 2), ["XTR.2.1: out-of-range"]],
      [passage([1], "PSA"), ["PSA.1.1: unknown-book"]],
    ] as const) {
      expect(validatePassage(output)).toEqual([]);
      expect(numberingProblems(output, customCanonFixture.numbering)).toEqual(expected);
    }
  });

  it("retains default KJV bounds when no numbering policy is supplied", () => {
    expect(numberingProblems(passage([6], "PSA", 23))).toEqual([]);
    expect(numberingProblems(passage([7], "PSA", 23))).toEqual(["PSA.23.7: out-of-range"]);
    expect(numberingProblems(passage([0]))).toEqual(["PSA.1.0: malformed"]);
    expect(numberingProblems(passage([2], "XTR"))).toEqual(["XTR.1.2: unknown-book"]);
  });
});

describe("validatePassage", () => {
  it("accepts a minimal passage", () => {
    expect(validatePassage({ book: "JHN", chapter: 1, blocks: [] })).toEqual([]);
  });

  it("reports sparse block entries", () => {
    expect(validatePassage({ book: "JHN", chapter: 1, blocks: Array.from({ length: 1 }) })).toEqual(
      [{ path: "$.blocks[0]", message: "Expected a block" }],
    );
  });

  it("reports a throwing getter without throwing", () => {
    const input = Object.defineProperty({ book: "JHN", chapter: 1 }, "blocks", {
      get() {
        throw new Error("getter failed");
      },
    });

    expect(validatePassage(input)).toEqual([
      { path: "$.blocks", message: "value could not be read: getter failed" },
    ]);
  });

  it("reports a throwing Proxy trap without throwing", () => {
    const input = new Proxy(
      { book: "JHN", chapter: 1, blocks: [] },
      {
        get() {
          throw new Error("proxy failed");
        },
      },
    );

    expect(validatePassage(input)).toEqual([
      { path: "$.book", message: "value could not be read: proxy failed" },
    ]);
  });

  it("accepts typed translation details through the package root", () => {
    const translation: PassageTranslation = {
      id: "example",
      name: "Example",
      language: "ara",
      direction: "rtl",
    };

    const passage: Passage = { book: "JHN", chapter: 1, translation, blocks: [] };
    const issues: PassageIssue[] = validatePassage(passage);
    expect(issues).toEqual([]);
  });

  it("rejects cyclic inline content without throwing", () => {
    const content: unknown[] = [];
    content.push({ kind: "em", children: content });

    expect(
      validatePassage({
        book: "JHN",
        chapter: 1,
        blocks: [{ kind: "heading", level: 1, text: "Title", content }],
      }).map((issue) => issue.path),
    ).toEqual(["$.blocks[0].content[0].children"]);
  });

  it("locates broken guarantees", () => {
    const issues = validatePassage({
      book: "",
      chapter: 0,
      translation: { id: "x", direction: "up" },
      blocks: [
        { kind: "para", verses: [verse(2, false), verse(1), verse(1)] },
        { kind: "poetry", indent: 5, verses: [] },
        { kind: "heading", level: 1, text: "A", content: [{ kind: "text", text: "B" }] },
        { kind: "para", verses: [{ ...verse(3), content: [{ kind: "char", children: [] }] }] },
        { kind: "aside" },
      ],
    });

    expect(issues.map((issue) => issue.path)).toEqual([
      "$.book",
      "$.chapter",
      "$.translation.direction",
      "$.blocks[0].verses[0].start",
      "$.blocks[0].verses[2].start",
      "$.blocks[1].indent",
      "$.blocks[2].text",
      "$.blocks[3].verses[0].content[0].marker",
      "$.blocks[4].kind",
    ]);
  });

  it.each([null, "passage", []])("rejects non-objects: %j", (input) => {
    expect(validatePassage(input)).toEqual([{ path: "$", message: "Expected an object" }]);
  });

  it("locates a continuation in the second segment", () => {
    expect(
      validatePassage({
        book: "JHN",
        chapter: 1,
        blocks: [{ kind: "para", verses: [verse(1), verse(3, false)] }],
      }),
    ).toEqual([
      { path: "$.blocks[0].verses[1].start", message: "Verse 3 continues before it starts" },
    ]);
  });

  it.each([
    [
      "a later start inside a bridge",
      [{ ...verse(3), identity: { start: { number: 3 }, end: { number: 4 } } }, verse(4)],
      1,
      4,
      3,
    ],
    [
      "a bridge over an earlier start",
      [verse(3), { ...verse(2), identity: { start: { number: 2 }, end: { number: 3 } } }],
      1,
      2,
      3,
    ],
  ])("reports overlapping coverage: %s", (_, verses, index, verse, owner) => {
    expect(
      validatePassage({ book: "JHN", chapter: 1, blocks: [{ kind: "para", verses }] }),
    ).toEqual([
      {
        path: `$.blocks[0].verses[${index}]`,
        message: `Verse ${verse} overlaps verses covered by verse ${owner}`,
      },
    ]);
  });

  it("accepts a suffix continuation inside its own bridge", () => {
    const bridge = {
      ...verse(3),
      identity: { start: { number: 3, suffix: "a" }, end: { number: 4 } },
    };

    const continuation = { ...verse(3, false), identity: { start: { number: 3, suffix: "b" } } };

    expect(
      validatePassage({
        book: "JHN",
        chapter: 1,
        blocks: [{ kind: "para", verses: [bridge, continuation, verse(5)] }],
      }),
    ).toEqual([]);
  });

  it("reports translation, identity, inline and table issues in document order", () => {
    const issues = validatePassage({
      book: "JHN",
      chapter: 1,
      translation: { id: "", direction: "up" },
      blocks: [
        {
          kind: "para",
          verses: [
            {
              ...verse(3),
              identity: { start: { number: 2 }, end: { number: 1 } },
              content: [
                { kind: "char", marker: "", children: [] },
                { kind: "link", href: 7, children: [] },
                { kind: "unknown" },
                { kind: "toString" },
              ],
            },
          ],
        },
        { kind: "table", rows: [{ cells: [{ marker: "tc1", colspan: 0, verses: [] }] }] },
      ],
    });

    expect(issues.map((issue) => issue.path)).toEqual([
      "$.translation.id",
      "$.translation.direction",
      "$.blocks[0].verses[0].identity.start",
      "$.blocks[0].verses[0].identity.end",
      "$.blocks[0].verses[0].content[0].marker",
      "$.blocks[0].verses[0].content[1].href",
      "$.blocks[0].verses[0].content[2].kind",
      "$.blocks[0].verses[0].content[3].kind",
      "$.blocks[1].rows[0].cells[0].colspan",
    ]);
  });

  it.each([
    [null, ""],
    [{ kind: "unknown" }, ".kind"],
    [{ kind: "em", children: null }, ".children"],
    [{ kind: "text", text: 7 }, ".text"],
  ])("reports malformed heading content without throwing: %j", (node, suffix) => {
    expect(
      validatePassage({
        book: "JHN",
        chapter: 1,
        blocks: [{ kind: "heading", level: 1, text: "Title", content: [node] }],
      }).map((issue) => issue.path),
    ).toEqual([`$.blocks[0].content[0]${suffix}`]);
  });

  it.each([
    [{ chapter: 1, blocks: [] }, "$.book"],
    [{ book: "JHN", chapter: 1.5, blocks: [] }, "$.chapter"],
    [{ book: "JHN", chapter: 1, translation: {}, blocks: [] }, "$.translation.id"],
    [{ book: "JHN", chapter: 1, translation: "invalid", blocks: [] }, "$.translation"],
  ])("reports missing and malformed fields: %j", (input, path) => {
    expect(validatePassage(input).map((issue) => issue.path)).toEqual([path]);
  });
});

it("keeps the real BSB Psalm 23 title at the start of verse 1", () => {
  const passage = fromFreeUseBible(structuredClone(bsbPsalm23));

  const first = passage.blocks
    .flatMap((block) => (block.kind === "para" || block.kind === "poetry" ? block.verses : []))
    .find((segment) => segment.verse === 1);

  expect(first?.content[0]).toMatchObject({ kind: "char", marker: "d" });

  const psalmAdapter = ADAPTERS.find((adapter) => adapter.name === "Free Use Bible");

  const psalmFixture = psalmAdapter?.fixtures.find((fixture) =>
    fixture.name.startsWith("BSB Psalm 23"),
  );

  if (!psalmAdapter || !psalmFixture) throw new Error("Expected Free Use Bible Psalm 23 fixture");
  expect(verseText(passage, 1)).toBe(psalmAdapter.sourceVerses(psalmFixture).get(1));
});
