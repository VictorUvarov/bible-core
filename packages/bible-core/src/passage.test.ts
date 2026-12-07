import { describe, expect, it } from "vite-plus/test";
import {
  decorate,
  decoratePassage,
  inlineText,
  verseText,
  type Inline,
  type Passage,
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

    for (const verse of [1, 2, 3]) {
      const joined = passage.blocks
        .flatMap((block) => {
          if (block.kind === "para" || block.kind === "poetry") return block.verses;
          if (block.kind === "table")
            return block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.verses));

          return [];
        })
        .filter((segment) => segment.verse === verse)
        .map((segment) => inlineText(segment.content))
        .join("");

      expect(joined).toBe(verseText(passage, verse));
    }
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
