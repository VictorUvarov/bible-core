import { describe, expect, it } from "vite-plus/test";
import {
  decorate,
  decoratePassage,
  inlineText,
  resolveVerse,
  selectVerses,
  verseText,
  validatePassage,
  type Inline,
  type Passage,
  type VerseSegment,
} from "./passage.ts";

const text = (text: string): Inline => ({ kind: "text", text });
const wj = (value: string): Inline => ({ kind: "wj", children: [text(value)] });
const note: Inline = { kind: "note", text: "note" };

const link = (href: string, value: string): Inline => ({
  kind: "link",
  href,
  children: [text(value)],
});

describe("decorate", () => {
  it("keeps a link intact when a highlight crosses into it", () => {
    const range = { start: 1, end: 4, id: "a" };

    expect(decorate([text("ab"), link("/x", "cd"), text("ef")], [range])).toEqual([
      { kind: "text", text: "a", annotations: [] },
      { kind: "text", text: "b", annotations: [range] },
      { kind: "link", href: "/x", children: [{ kind: "text", text: "cd", annotations: [range] }] },
      { kind: "text", text: "ef", annotations: [] },
    ]);

    expect(decorate([text("ab"), link("/x", "cd"), text("ef")], [{ start: 1, end: 3 }])[2]).toEqual(
      {
        kind: "link",
        href: "/x",
        children: [
          { kind: "text", text: "c", annotations: [{ start: 1, end: 3 }] },
          { kind: "text", text: "d", annotations: [] },
        ],
      },
    );
  });

  it("counts notes as zero width and preserves nested emphasis and red letters", () => {
    const range = { start: 2, end: 4 };

    expect(
      decorate([text("a"), wj("b"), note, { kind: "em", children: [wj("cd")] }], [range]),
    ).toEqual([
      { kind: "text", text: "a", annotations: [] },
      { kind: "wj", children: [{ kind: "text", text: "b", annotations: [] }] },
      { kind: "note", text: "note" },
      {
        kind: "em",
        children: [{ kind: "wj", children: [{ kind: "text", text: "cd", annotations: [range] }] }],
      },
    ]);
  });
});

describe("highlight and red-letter boundaries", () => {
  it("splits at both kinds of boundary while preserving range metadata", () => {
    const highlight = { id: "h", start: 2, end: 5, hasNote: true };

    expect(decorate([text("a"), wj("bcd"), text("ef")], [highlight])).toEqual([
      { kind: "text", text: "a", annotations: [] },
      {
        kind: "wj",
        children: [
          { kind: "text", text: "b", annotations: [] },
          { kind: "text", text: "cd", annotations: [highlight] },
        ],
      },
      { kind: "text", text: "e", annotations: [highlight] },
      { kind: "text", text: "f", annotations: [] },
    ]);
  });

  it("keeps red text on both sides of a footnote", () => {
    expect(decorate([text("a"), wj("b"), note, wj("c"), text("d")], [])).toEqual([
      { kind: "text", text: "a", annotations: [] },
      { kind: "wj", children: [{ kind: "text", text: "b", annotations: [] }] },
      { kind: "note", text: "note" },
      { kind: "wj", children: [{ kind: "text", text: "c", annotations: [] }] },
      { kind: "text", text: "d", annotations: [] },
    ]);
  });

  it("splits multiple disjoint ranges and keeps the rendered text", () => {
    const first = { start: 0, end: 2 };
    const second = { start: 3, end: 6 };
    const nodes = decorate([text("In the beginning")], [first, second]);

    expect(nodes).toEqual([
      { kind: "text", text: "In", annotations: [first] },
      { kind: "text", text: " ", annotations: [] },
      { kind: "text", text: "the", annotations: [second] },
      { kind: "text", text: " beginning", annotations: [] },
    ]);
  });

  it("handles highlights at link boundaries and no highlights", () => {
    const content: Inline[] = [text("In "), link("/god", "God"), text(" we trust")];
    const range = { start: 3, end: 6 };

    expect(decorate(content, [range])).toEqual([
      { kind: "text", text: "In ", annotations: [] },
      {
        kind: "link",
        href: "/god",
        children: [{ kind: "text", text: "God", annotations: [range] }],
      },
      { kind: "text", text: " we trust", annotations: [] },
    ]);

    expect(decorate(content, [])).toEqual([
      { kind: "text", text: "In ", annotations: [] },
      { kind: "link", href: "/god", children: [{ kind: "text", text: "God", annotations: [] }] },
      { kind: "text", text: " we trust", annotations: [] },
    ]);
  });
});

it("retains all overlapping annotation metadata across a link and note", () => {
  const first = { start: 0, end: 4, id: "first", color: "amber" };
  const second = { start: 2, end: 5, id: "second", metadata: { tag: 1 } };

  expect(decorate([text("ab"), note, link("/x", "cd"), text("e")], [first, second])).toEqual([
    { kind: "text", text: "ab", annotations: [first] },
    { kind: "note", text: "note" },
    {
      kind: "link",
      href: "/x",
      children: [{ kind: "text", text: "cd", annotations: [first, second] }],
    },
    { kind: "text", text: "e", annotations: [second] },
  ]);
});

describe("inlineText", () => {
  it("includes nested links, emphasis and words of Jesus while omitting notes", () => {
    const content: Inline[] = [
      { kind: "text", text: "He said " },
      { kind: "em", children: [{ kind: "wj", children: [{ kind: "text", text: "truly" }] }] },
      { kind: "text", text: " " },
      { kind: "link", href: "/god", children: [{ kind: "text", text: "God" }] },
      { kind: "note", text: "a note" },
      { kind: "text", text: " lives." },
    ];

    expect(inlineText(content)).toBe("He said truly God lives.");
  });
});

describe("verse-level text and decoration", () => {
  const passage: Passage = {
    book: "TEST",
    chapter: 1,
    blocks: [
      { kind: "heading", level: 1, text: "ignored", content: [text("ignored")] },
      {
        kind: "poetry",
        indent: 1,
        verses: [
          { verse: 1, start: true, content: [text("ab"), note, text("cd")] },
          {
            verse: 2,
            start: true,
            identity: { start: { number: 2 }, end: { number: 3 } },
            content: [text("XY")],
          },
        ],
      },
      { kind: "lineBreak" },
      { kind: "poetry", indent: 2, verses: [{ verse: 1, start: false, content: [text("ef")] }] },
      { kind: "poetry", indent: 1, verses: [{ verse: 1, start: false, content: [text("gh")] }] },
      {
        kind: "table",
        rows: [
          {
            cells: [{ marker: "tc1", verses: [{ verse: 1, start: false, content: [text("ij")] }] }],
          },
        ],
      },
    ],
  };

  it("joins segments in document order, including table cells and bridge start verses", () => {
    expect(verseText(passage, 1)).toBe("abcdefghij");
    expect(verseText(passage, 2)).toBe("XY");
    expect(verseText(passage, 3)).toBe("");
    expect(verseText(passage, 99)).toBe("");
  });

  it("tracks offsets and preserves overlapping range identities across segments and notes", () => {
    const before = structuredClone(passage);
    const crossing = { start: 1, end: 5, id: "crossing" };
    const overlap = { start: 3, end: 6, id: "overlap" };
    const result = decoratePassage(passage, new Map([[1, [crossing, overlap]]]));
    const first = result.blocks[1];
    const second = result.blocks[3];
    const third = result.blocks[4];
    const table = result.blocks[5];

    if (
      first.kind !== "poetry" ||
      second.kind !== "poetry" ||
      third.kind !== "poetry" ||
      table.kind !== "table"
    )
      throw new Error("unexpected block");

    expect([
      first.verses[0].offset,
      first.verses[1].offset,
      second.verses[0].offset,
      third.verses[0].offset,
      table.rows[0].cells[0].verses[0].offset,
    ]).toEqual([0, 0, 4, 6, 8]);

    expect(first.verses[0].content).toEqual([
      { kind: "text", text: "a", annotations: [] },
      { kind: "text", text: "b", annotations: [crossing] },
      note,
      { kind: "text", text: "c", annotations: [crossing] },
      { kind: "text", text: "d", annotations: [crossing, overlap] },
    ]);

    expect(second.verses[0].content).toEqual([
      { kind: "text", text: "e", annotations: [crossing, overlap] },
      { kind: "text", text: "f", annotations: [overlap] },
    ]);

    const run = second.verses[0].content[0];

    if (run.kind !== "text") throw new Error("unexpected inline");
    expect(run.annotations[0]).toBe(crossing);
    expect(run.annotations[1]).toBe(overlap);
    expect(first.verses[1].content).toEqual([{ kind: "text", text: "XY", annotations: [] }]);
    expect(passage).toEqual(before);
  });
});

describe("verse coverage and selection", () => {
  const zero: VerseSegment = { verse: 0, start: true, content: [text("title")] };
  const ordinary: VerseSegment = { verse: 13, start: true, content: [text("ordinary")] };

  const bridge: VerseSegment = {
    verse: 11,
    start: true,
    identity: { start: { number: 11, suffix: "a" }, end: { number: 12, suffix: "b" } },
    content: [text("A😀"), note, { kind: "break" }],
  };

  const bridgeSegments: VerseSegment[] = [
    bridge,
    { verse: 11, start: false, content: [text("bc")] },
    { verse: 11, start: false, content: [text("de")] },
    { verse: 11, start: false, content: [text("f")] },
    { verse: 11, start: false, content: [text("g")] },
  ];

  const suffix: VerseSegment = {
    verse: 5,
    start: true,
    identity: { start: { number: 5, suffix: "a" } },
    content: [text("part a")],
  };

  const suffixContinuation: VerseSegment = {
    verse: 5,
    start: false,
    identity: { start: { number: 5, suffix: "b" } },
    content: [text(" and b")],
  };

  const passage: Passage = {
    book: "TEST",
    chapter: 1,
    blocks: [
      { kind: "heading", level: 1, text: "ignored" },
      { kind: "para", verses: [ordinary, zero, bridge] },
      { kind: "lineBreak" },
      { kind: "para", verses: [bridgeSegments[1]] },
      { kind: "poetry", indent: 1, verses: [bridgeSegments[2]] },
      {
        kind: "table",
        rows: [
          {
            cells: [
              { marker: "tc1", verses: [bridgeSegments[3]] },
              { marker: "tc2", verses: [bridgeSegments[4], suffix] },
            ],
          },
          { cells: [{ marker: "tc1", verses: [suffixContinuation] }] },
        ],
      },
    ],
  };

  it("resolves bridge coverage to the original start segment", () => {
    expect(resolveVerse(passage, 11)).toBe(bridge);
    expect(resolveVerse(passage, 12)).toBe(bridge);
    expect(resolveVerse(passage, 13)).toBe(ordinary);
    expect(resolveVerse(passage, 0)).toBe(zero);
    expect(resolveVerse(passage, 5)).toBe(suffix);
    expect(resolveVerse(passage, 6)).toBeUndefined();
    expect(resolveVerse(passage, 99)).toBeUndefined();
  });

  it("matches nothing for invalid or empty input", () => {
    expect(resolveVerse(passage, 11.5)).toBeUndefined();
    expect(resolveVerse(passage, Infinity)).toBeUndefined();
    expect(resolveVerse(passage, NaN)).toBeUndefined();
    expect(resolveVerse(passage, -1)).toBeUndefined();
    expect(selectVerses(passage, [11.5, Infinity, NaN, -1])).toEqual([]);
    expect(selectVerses(passage, [])).toEqual([]);
    expect(resolveVerse({ ...passage, blocks: [] }, 11)).toBeUndefined();
    expect(selectVerses({ ...passage, blocks: [] }, [11])).toEqual([]);
  });

  it.each([[11], [12], [11, 12], [12, 11, 12]])(
    "selects the complete bridge once for %j",
    (...verses) => {
      expect(selectVerses(passage, verses)).toEqual([bridgeSegments]);
    },
  );

  it("returns visible text for the bridge start key only", () => {
    expect(verseText(passage, 11)).toBe("A😀bcdefg");
    expect(verseText(passage, 12)).toBe("");
  });

  it("keeps passage order, verse zero, suffixes and all table continuations", () => {
    const before = structuredClone(passage);
    const groups = selectVerses(passage, [5, 12, 99, 0, 13, 11, 6]);

    expect(groups).toEqual([[ordinary], [zero], bridgeSegments, [suffix, suffixContinuation]]);

    expect(
      groups.map((group) => group.map((segment) => inlineText(segment.content)).join("")),
    ).toEqual(["ordinary", "title", "A😀bcdefg", "part a and b"]);

    expect(groups[2][0]).toBe(bridge);
    expect(selectVerses(passage, [99, 6])).toEqual([]);
    expect(passage).toEqual(before);
  });

  it("resolves overlapping identities to the first group in document order", () => {
    const later: VerseSegment = {
      verse: 12,
      start: true,
      identity: { start: { number: 12 }, end: { number: 14 } },
      content: [text("later")],
    };

    const overlap: Passage = {
      ...passage,
      blocks: [...passage.blocks, { kind: "para", verses: [later] }],
    };

    expect(resolveVerse(overlap, 12)).toBe(bridge);
    expect(resolveVerse(overlap, 13)).toBe(ordinary);
    expect(resolveVerse(overlap, 14)).toBe(later);
    expect(selectVerses(overlap, [12])).toEqual([bridgeSegments]);
    expect(selectVerses(overlap, [14, 12, 11, 13])).toEqual([[ordinary], bridgeSegments, [later]]);

    const reversed: Passage = {
      ...passage,
      blocks: [{ kind: "para", verses: [later] }, ...passage.blocks],
    };

    expect(resolveVerse(reversed, 12)).toBe(later);
    expect(selectVerses(reversed, [12])).toEqual([[later]]);
  });

  it("decorates combined bridge text under the start key with UTF-16 offsets", () => {
    const start = resolveVerse(passage, 12);

    if (!start) throw new Error("missing bridge");
    const range = { start: 1, end: 8, id: "bridge" };
    const decorated = decoratePassage(passage, new Map([[start.verse, [range]]]));

    const selected = decorated.blocks
      .flatMap((block) => {
        if (block.kind === "para" || block.kind === "poetry") return block.verses;
        if (block.kind === "table")
          return block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.verses));

        return [];
      })
      .filter((segment) => segment.verse === 11);

    expect(verseText(passage, start.verse)).toBe("A😀bcdefg");
    expect(selected.map((segment) => segment.offset)).toEqual([0, 3, 5, 7, 8]);

    expect(selected.map((segment) => segment.content)).toEqual([
      [
        { kind: "text", text: "A", annotations: [] },
        { kind: "text", text: "😀", annotations: [range] },
        note,
        { kind: "break" },
      ],
      [{ kind: "text", text: "bc", annotations: [range] }],
      [{ kind: "text", text: "de", annotations: [range] }],
      [{ kind: "text", text: "f", annotations: [range] }],
      [{ kind: "text", text: "g", annotations: [] }],
    ]);

    expect(decoratePassage(passage, new Map([[12, [range]]]))).toEqual(
      decoratePassage(passage, new Map()),
    );
  });
});

describe("presentation spaces", () => {
  const space: Inline = { kind: "space" };
  const content = [text("only"), note, space, text("Son")];

  const passage: Passage = {
    book: "TEST",
    chapter: 1,
    blocks: [
      { kind: "heading", level: 1, text: "onlySon", content },
      { kind: "para", verses: [{ verse: 1, start: true, content: content.slice(0, 3) }] },
      {
        kind: "poetry",
        indent: 1,
        verses: [{ verse: 1, start: false, content: content.slice(3) }],
      },
    ],
  };

  it("omits spaces from text and decorates Son at offsets 4–7", () => {
    const range = { start: 4, end: 7 };

    const expected = [
      { kind: "text", text: "only", annotations: [] },
      note,
      space,
      { kind: "text", text: "Son", annotations: [range] },
    ];

    expect(inlineText(content)).toBe("onlySon");
    expect(verseText(passage, 1)).toBe("onlySon");
    expect(decorate(content, [range])).toEqual(expected);
    expect(decorate(content, [range])[2]).toBe(space);

    const decorated = decoratePassage(passage, new Map([[1, [range]]]));

    const segments = decorated.blocks.flatMap((block) =>
      block.kind === "para" || block.kind === "poetry" ? block.verses : [],
    );

    expect(segments.map((segment) => segment.offset)).toEqual([0, 4]);
    expect(segments.flatMap((segment) => segment.content)).toEqual(expected);
  });

  it("accepts spaces in verses, headings and nested containers", () => {
    expect(validatePassage(passage)).toEqual([]);

    expect(
      validatePassage({
        ...passage,
        blocks: [
          {
            kind: "para",
            verses: [{ verse: 1, start: true, content: [{ kind: "em", children: content }] }],
          },
        ],
      }),
    ).toEqual([]);

    expect(inlineText([{ kind: "em", children: content }])).toBe("onlySon");
  });

  it("keeps text, annotations and segment offsets unchanged without presentation spaces", () => {
    const withoutSpaces: Passage = {
      ...passage,
      blocks: passage.blocks.map((block) =>
        block.kind === "para" || block.kind === "poetry"
          ? {
              ...block,
              verses: block.verses.map((segment) => ({
                ...segment,
                content: segment.content.filter((node) => node.kind !== "space"),
              })),
            }
          : block,
      ),
    };

    const ranges = new Map([[1, [{ start: 4, end: 7 }]]]);

    const segments = (value: ReturnType<typeof decoratePassage>) =>
      value.blocks
        .flatMap((block) => (block.kind === "para" || block.kind === "poetry" ? block.verses : []))
        .map((segment) => ({
          ...segment,
          content: segment.content.filter((node) => node.kind !== "space"),
        }));

    expect(verseText(withoutSpaces, 1)).toBe("onlySon");

    expect(segments(decoratePassage(passage, ranges))).toEqual(
      segments(decoratePassage(withoutSpaces, ranges)),
    );
  });
});
