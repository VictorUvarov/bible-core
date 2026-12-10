import { describe, expect, it } from "vite-plus/test";
import { fromUsj, fromUsjChapters, type UsjNode } from "./usj.ts";
import { inlineText, SourceError } from "../passage.ts";
import psalm from "./__fixtures__/psalm23.json";
import luke from "./__fixtures__/luke2.json";
import john from "./__fixtures__/john14.json";

const chapter = (content: UsjNode[], n = 1): UsjNode => ({
  type: "USJ",
  content: [{ type: "book", code: "TST" }, { type: "chapter", number: n }, ...content],
});

describe("USJ adapter", () => {
  it("preserves verse identity across poetry blocks", () => {
    const passage = fromUsj(psalm);

    expect(passage.blocks[0]).toMatchObject({
      kind: "heading",
      level: 0,
      text: "A Psalm of David.",
    });

    const first = passage.blocks[1];
    const second = passage.blocks[2];
    if (first.kind !== "poetry" || second.kind !== "poetry") throw new Error("expected poetry");
    expect([first.indent, second.indent]).toEqual([1, 2]);
    expect([first.verses[0].start, second.verses[0].start]).toEqual([true, false]);
    expect(first.verses[0].identity).toEqual(second.verses[0].identity);

    expect(inlineText(first.verses[0].content) + inlineText(second.verses[0].content)).toBe(
      "The LORD is my shepherd;I shall not want.",
    );
  });

  it("converts headings, structured notes and red-letter verses", () => {
    expect(fromUsj(luke).blocks[0]).toMatchObject({
      kind: "heading",
      level: 1,
      text: "The Shepherds and the Angels",
    });

    expect(JSON.stringify(fromUsj(luke))).toContain('"caller":"a"');
    const block = fromUsj(john).blocks[0];
    if (block.kind !== "para") throw new Error("expected paragraph");
    expect(block.verses.map((verse) => verse.content[0].kind)).toEqual(["wj", "wj", "wj"]);
  });

  it("retains unknown inline styles and their attributes", () => {
    const doc = chapter([
      {
        type: "para",
        marker: "p",
        content: [
          { type: "verse", number: 1 },
          { type: "char", marker: "xyz", custom: "value", content: ["word"] },
        ],
      },
    ]);

    const block = fromUsj(doc).blocks[0];
    if (block.kind !== "para") throw new Error("expected paragraph");

    expect(block.verses[0].content).toEqual([
      {
        kind: "char",
        marker: "xyz",
        attributes: { custom: "value" },
        children: [{ kind: "text", text: "word" }],
      },
    ]);
  });

  it("excludes footnotes from heading text while preserving their structured content", () => {
    const result = fromUsj(
      chapter([
        {
          type: "para",
          marker: "s1",
          content: [
            "A ",
            {
              type: "char",
              marker: "it",
              content: [
                "heading",
                {
                  type: "note",
                  marker: "f",
                  caller: "+",
                  content: ["outer ", { type: "note", marker: "f", content: ["inner"] }],
                },
              ],
            },
          ],
        },
      ]),
    );

    expect(result.blocks[0]).toMatchObject({
      kind: "heading",
      text: "A heading",
      content: [
        { kind: "text", text: "A " },
        {
          kind: "em",
          children: [
            { kind: "text", text: "heading" },
            {
              kind: "note",
              caller: "+",
              text: "outer inner",
              content: [
                { kind: "text", text: "outer " },
                { kind: "note", text: "inner" },
              ],
            },
          ],
        },
      ],
    });
  });

  it("preserves bridge endpoints and suffixes across table cells and structured notes", () => {
    const doc = chapter([
      { type: "para", marker: "s4", content: ["Heading"] },
      {
        type: "table",
        content: [
          {
            type: "table:row",
            marker: "tr",
            content: [
              {
                type: "table:cell",
                marker: "tc1",
                align: "right",
                colspan: "2",
                content: [{ type: "verse", number: "3a-4b" }, "first"],
              },
              {
                type: "table:cell",
                marker: "tc2",
                content: [
                  "second",
                  {
                    type: "note",
                    marker: "f",
                    caller: "+",
                    content: [{ type: "char", marker: "ft", content: ["note"] }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);

    const result = fromUsj(doc);
    expect(result.blocks[0]).toMatchObject({ kind: "heading", level: 4 });
    const table = result.blocks[1];
    if (table.kind !== "table") throw new Error("expected table");
    const [first, second] = table.rows[0].cells;
    expect(first.align).toBe("right");
    expect(first.colspan).toBe(2);

    expect(first.verses[0].identity).toEqual({
      start: { number: 3, suffix: "a" },
      end: { number: 4, suffix: "b" },
    });

    expect(second.verses[0]).toMatchObject({ identity: first.verses[0].identity, start: false });

    expect(second.verses[0].content[1]).toMatchObject({
      kind: "note",
      caller: "+",
      marker: "f",
      content: [{ kind: "char", marker: "ft" }],
    });
  });

  it("returns chapters in order and rejects multi-chapter single conversion", () => {
    const doc: UsjNode = {
      type: "USJ",
      content: [
        { type: "book", code: "TST" },
        ...[1, 2].flatMap((number) => [
          { type: "chapter", number },
          {
            type: "para",
            marker: "p",
            content: [{ type: "verse", number: 1 }, `chapter ${number}`],
          },
        ]),
      ],
    };

    expect(fromUsjChapters(doc).map((p) => p.chapter)).toEqual([1, 2]);
    expect(() => fromUsj(doc)).toThrow(SourceError);
  });

  it("throws a located error for unsupported structures", () => {
    const doc = chapter([{ type: "sidebar", marker: "esb" }]);

    try {
      fromUsjChapters(doc);

      throw new Error("expected error");
    } catch (error) {
      expect(error).toBeInstanceOf(SourceError);
      expect(error).toMatchObject({ path: "$.content[2]", marker: "esb" });
    }
  });
});

it.each([1, 2, 3, 4])("retains section heading level %i", (level) => {
  const result = fromUsj(chapter([{ type: "para", marker: `s${level}`, content: ["Title"] }]));
  expect(result.blocks[0]).toMatchObject({ kind: "heading", level, marker: `s${level}` });
});

it("maps the unnumbered section marker s to heading level 1", () => {
  const result = fromUsj(chapter([{ type: "para", marker: "s", content: ["Title"] }]));
  expect(result.blocks[0]).toMatchObject({ kind: "heading", level: 1, marker: "s" });
});

it.each([
  [null, "$"],
  [{ type: "USJ", content: [null] }, "$.content[0]"],
  [
    {
      type: "USJ",
      content: [
        { type: "book", code: "TST" },
        { type: "chapter", number: 1 },
        { type: "para", marker: "p", content: null },
      ],
    },
    "$.content[2].content",
  ],
  [
    {
      type: "USJ",
      content: [
        { type: "book", code: "TST" },
        { type: "chapter", number: 1 },
        { type: "table", content: [null] },
      ],
    },
    "$.content[2].content[0]",
  ],
  [{ type: "USJ", content: [{ type: "chapter", number: 1 }] }, "$.content[0]"],
])("rejects malformed USJ with source path %s", (input, path) => {
  try {
    fromUsj(input);

    throw new Error("expected SourceError");
  } catch (error) {
    expect(error).toBeInstanceOf(SourceError);
    expect(error).toMatchObject({ path });
  }
});

it.each([
  [
    {
      type: "USJ",
      content: [
        { type: "book", code: "TST" },
        { type: "chapter", number: [] },
      ],
    },
    "$.content[1].number",
  ],
  [
    {
      type: "USJ",
      content: [
        { type: "book", code: "TST" },
        { type: "chapter", number: 1 },
        {
          type: "para",
          marker: "p",
          content: [
            { type: "verse", number: 1 },
            { type: "note", marker: "f", caller: 2, content: [] },
          ],
        },
      ],
    },
    "$.content[2].content[1].caller",
  ],
])("rejects invalid milestone and caller types", (input, path) => {
  try {
    fromUsj(input);

    throw new Error("expected SourceError");
  } catch (error) {
    expect(error).toBeInstanceOf(SourceError);
    expect(error).toMatchObject({ path });
  }
});

describe("USJ verse starts and marker content", () => {
  const verses = (...labels: (string | number)[]): UsjNode =>
    chapter([
      {
        type: "para",
        marker: "p",
        content: labels.flatMap((number) => [{ type: "verse", number }, `v${number}`]),
      },
    ]);

  it("groups distinct suffix labels under one numeric start", () => {
    const [block] = fromUsj(verses("1a", "1b")).blocks;

    expect(block).toMatchObject({
      verses: [
        { verse: 1, start: true, identity: { start: { number: 1, suffix: "a" } } },
        { verse: 1, start: false, identity: { start: { number: 1, suffix: "b" } } },
      ],
    });
  });

  it.each([
    [[1, 1], "1"],
    [["2a", "2A"], "2A"],
  ])("rejects repeated start labels %j at the repeated marker", (labels, marker) => {
    expect(() => fromUsj(verses(...labels))).toThrowError(
      new SourceError("Duplicate verse label", "$.content[2].content[2].number", marker),
    );
  });

  it.each([
    [["3-4", 4], "4", "$.content[2].content[2].number"],
    [[3, "2-3"], "2-3", "$.content[2].content[2].number"],
    [["3a-4", "3b", "4b"], "4b", "$.content[2].content[4].number"],
    [["3-4a", "4b"], "4b", "$.content[2].content[2].number"],
  ])("rejects overlapping verse coverage %j at the later marker", (labels, marker, at) => {
    expect(() => fromUsj(verses(...labels))).toThrowError(
      new SourceError("Overlapping verse coverage", at, marker),
    );
  });

  it("keeps a suffix continuation inside its own bridge", () => {
    const [block] = fromUsj(verses("3a-4", "3b", 5)).blocks;

    expect(block).toMatchObject({
      verses: [
        { verse: 3, start: true },
        { verse: 3, start: false },
        { verse: 5, start: true },
      ],
    });
  });

  it("compares bridge suffixes case-insensitively", () => {
    const [block] = fromUsj(verses("3a-3B")).blocks;

    expect(block).toMatchObject({
      verses: [
        { identity: { start: { number: 3, suffix: "a" }, end: { number: 3, suffix: "B" } } },
      ],
    });

    expect(() => fromUsj(verses("3B-3a"))).toThrowError(
      new SourceError("Invalid verse range", "$.content[2].content[0]", "3B-3a"),
    );
  });

  it("resets label tracking for each chapter", () => {
    const doc: UsjNode = {
      type: "USJ",
      content: [
        { type: "book", code: "TST" },
        ...[1, 2].flatMap((number) => [
          { type: "chapter", number },
          { type: "para", marker: "p", content: [{ type: "verse", number: 1 }, "text"] },
        ]),
      ],
    };

    expect(fromUsjChapters(doc).map((p) => p.blocks[0])).toMatchObject([
      { verses: [{ verse: 1, start: true }] },
      { verses: [{ verse: 1, start: true }] },
    ]);
  });

  it.each([
    ["chapter", { content: ["x"] }, {}, "$.content[1].content", "c"],
    ["verse", {}, { content: ["x"] }, "$.content[2].content[0].content", "v"],
  ])(
    "rejects nonempty %s children at their content path",
    (_, chapterExtra, verseExtra, at, marker) => {
      const doc: UsjNode = {
        type: "USJ",
        content: [
          { type: "book", code: "TST" },
          { type: "chapter", number: 1, marker: "c", ...chapterExtra },
          {
            type: "para",
            marker: "p",
            content: [{ type: "verse", number: 1, marker: "v", ...verseExtra }, "text"],
          },
        ],
      };

      expect(() => fromUsj(doc)).toThrowError(
        new SourceError("Content on this marker is not representable", at, marker),
      );
    },
  );

  it("accepts empty marker children and a book description", () => {
    const doc: UsjNode = {
      type: "USJ",
      content: [
        { type: "book", marker: "id", code: "TST", content: ["Test book description"] },
        { type: "chapter", number: 1, content: [] },
        { type: "para", marker: "p", content: [{ type: "verse", number: 1, content: [] }, "text"] },
      ],
    };

    expect(fromUsj(doc)).toMatchObject({
      book: "TST",
      blocks: [{ verses: [{ verse: 1, start: true, content: [{ kind: "text", text: "text" }] }] }],
    });
  });
});
