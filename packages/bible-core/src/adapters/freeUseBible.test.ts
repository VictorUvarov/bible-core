import { describe, expect, it } from "vite-plus/test";
import { fromFreeUseBible } from "./freeUseBible.ts";
import { SourceError } from "../passage.ts";
import chapterFixture from "./__fixtures__/free-use-bible.json";

// Synthetic prose follows the published standard chapter schema; it is not translation text.
function fixture() {
  return structuredClone(chapterFixture);
}

describe("Free Use Bible standard chapter adapter", () => {
  it("preserves chapter structure, verse continuations, formatted subtitles, notes and metadata", () => {
    const output = fromFreeUseBible(fixture());
    expect(output.book).toBe("PSA");
    expect(output.chapter).toBe(1);
    expect(output.metadata?.translation).toEqual(fixture().translation);

    expect(output.blocks).toEqual([
      { kind: "heading", level: 1, text: "A heading" },
      { kind: "lineBreak", marker: "p" },
      {
        kind: "heading",
        level: 0,
        marker: "hebrew_subtitle",
        text: "Title quote",
        content: [
          { kind: "text", text: "Title " },
          { kind: "wj", children: [{ kind: "text", text: "quote" }] },
          {
            kind: "note",
            text: "First note",
            marker: "f",
            caller: "+",
            attributes: { noteId: 0 },
            content: [{ kind: "text", text: "First note" }],
          },
        ],
      },
      {
        kind: "para",
        marker: "p",
        verses: [
          {
            verse: 1,
            start: true,
            content: [
              { kind: "text", text: "First " },
              {
                kind: "note",
                text: "First note",
                marker: "f",
                caller: "+",
                attributes: { noteId: 0 },
                content: [{ kind: "text", text: "First note" }],
              },
              { kind: "wj", children: [{ kind: "text", text: "spoken" }] },
            ],
          },
        ],
      },
      {
        kind: "para",
        marker: "m",
        verses: [
          {
            verse: 1,
            start: false,
            content: [
              { kind: "text", text: "continued" },
              {
                kind: "note",
                text: "Second note",
                marker: "f",
                caller: null,
                attributes: { noteId: 1 },
                content: [{ kind: "text", text: "Second note" }],
              },
            ],
          },
        ],
      },
      {
        kind: "poetry",
        indent: 1,
        verses: [{ verse: 2, start: true, content: [{ kind: "text", text: "Line one" }] }],
      },
      {
        kind: "poetry",
        indent: 2,
        verses: [{ verse: 2, start: false, content: [{ kind: "text", text: "Line two" }] }],
      },
    ]);
  });

  it("preserves plain line breaks and inline headings within a verse", () => {
    const source = fixture();

    source.chapter.content = [
      {
        type: "verse",
        number: 1,
        content: ["a", { lineBreak: true }, "b", { heading: "Break" }, "c"],
      },
    ];

    expect(fromFreeUseBible(source).blocks).toEqual([
      {
        kind: "para",
        verses: [
          {
            verse: 1,
            start: true,
            content: [{ kind: "text", text: "a" }, { kind: "break" }, { kind: "text", text: "b" }],
          },
        ],
      },
      { kind: "heading", level: 1, text: "Break" },
      {
        kind: "para",
        verses: [{ verse: 1, start: false, content: [{ kind: "text", text: "c" }] }],
      },
    ]);
  });

  it("reports unknown structures, unresolved notes and word data with paths", () => {
    const source = fixture();
    expect(() => fromFreeUseBible({ ...source, wordData: {} })).toThrow(SourceError);
    expect(() => fromFreeUseBible(source, { verses: {} })).toThrow(SourceError);

    expect(() =>
      fromFreeUseBible({ ...source, chapter: { ...source.chapter, content: [{ type: "table" }] } }),
    ).toThrow(/Unsupported chapter content/);

    expect(() =>
      fromFreeUseBible({ ...source, chapter: { ...source.chapter, footnotes: [] } }),
    ).toThrow(/Unknown footnote ID/);

    expect(() =>
      fromFreeUseBible({
        ...source,
        chapter: { ...source.chapter, content: [{ type: "verse", number: "1", content: [] }] },
      }),
    ).toThrow(/nonnegative verse number/);

    try {
      fromFreeUseBible({
        ...source,
        chapter: { ...source.chapter, content: [{ type: "unknown" }] },
      });

      throw new Error("expected source error");
    } catch (error) {
      expect(error).toBeInstanceOf(SourceError);
      expect((error as SourceError).path).toBe("$.chapter.content[0]");
    }
  });
});

it("preserves an empty verse and its identity", () => {
  const source = fixture();

  source.chapter.content = [
    { type: "verse", number: 0, content: [] },
    { type: "verse", number: 1, content: [] },
  ];

  expect(fromFreeUseBible(source).blocks).toEqual([
    {
      kind: "para",
      verses: [
        { verse: 0, start: true, content: [] },
        { verse: 1, start: true, content: [] },
      ],
    },
  ]);
});

it.each([
  [{ noteId: -1 }, "Unknown footnote ID", ".noteId"],
  [{ noteId: 99 }, "Unknown footnote ID", ".noteId"],
  [{ noteId: 0.5 }, "Invalid footnote reference", ""],
  [{ noteId: -0.5 }, "Invalid footnote reference", ""],
  [{ noteId: Number.MAX_SAFE_INTEGER + 1 }, "Invalid footnote reference", ""],
  [{ noteId: "0" }, "Invalid footnote reference", ""],
  [{ noteId: null }, "Invalid footnote reference", ""],
  [{ noteId: -1, text: "extra" }, "Invalid footnote reference", ""],
])("preserves footnote reference errors for %j", (reference, message, suffix) => {
  const source = fixture();

  const input = {
    ...source,
    chapter: { ...source.chapter, content: [{ type: "verse", number: 1, content: [reference] }] },
  };

  expect(() => fromFreeUseBible(input)).toThrowError(
    new SourceError(message, `$.chapter.content[0].content[0]${suffix}`),
  );
});

it.each([
  [
    [{ heading: "Heading" }],
    [
      { kind: "para", verses: [{ verse: 1, start: true, content: [] }] },
      { kind: "heading", level: 1, text: "Heading" },
    ],
  ],
  [
    [{ lineBreak: true, paragraph: "p" }],
    [{ kind: "para", verses: [{ verse: 1, start: true, content: [] }] }],
  ],
])("preserves a verse containing only structure", (content, expected) => {
  const source = fixture();
  const chapter = { ...source.chapter, content: [{ type: "verse", number: 1, content }] };
  expect(fromFreeUseBible({ ...source, chapter }).blocks).toEqual(expected);
});
