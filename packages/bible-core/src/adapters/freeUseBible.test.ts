import { describe, expect, it } from "vite-plus/test";
import { fromFreeUseBible } from "./freeUseBible.ts";
import { SourceError, selectVerses, validatePassage, verseText, type Passage } from "../passage.ts";
import chapterFixture from "./__fixtures__/free-use-bible.json";
import john from "./__fixtures__/free-use-bible/bsb-jhn-3.json";
import psalm from "./__fixtures__/free-use-bible/bsb-psa-23.json";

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

it("keeps a descriptive title as marked verse text", () => {
  const source = fixture();

  source.chapter.content = [
    {
      type: "verse",
      number: 1,
      content: [
        { text: "A Psalm of David.", descriptive: true },
        { text: "Line", poem: 1 },
      ],
    },
  ];

  expect(fromFreeUseBible(source).blocks).toEqual([
    {
      kind: "para",
      verses: [
        {
          verse: 1,
          start: true,
          content: [
            { kind: "char", marker: "d", children: [{ kind: "text", text: "A Psalm of David." }] },
          ],
        },
      ],
    },
    {
      kind: "poetry",
      indent: 1,
      verses: [{ verse: 1, start: false, content: [{ kind: "text", text: "Line" }] }],
    },
  ]);

  source.chapter.content = [{ type: "verse", number: 1, content: [{ text: "x", descriptive: 1 }] }];

  expect(() => fromFreeUseBible(source)).toThrowError(
    new SourceError("Expected a boolean", "$.chapter.content[0].content[0].descriptive"),
  );
});

it("exposes typed translation details", () => {
  expect(fromFreeUseBible(fixture()).translation).toEqual({
    id: "sample",
    language: "ara",
    direction: "rtl",
  });

  const source = fixture();

  const translation = {
    ...source.translation,
    name: "Sample translation",
    extra: { retained: true },
  };

  const output = fromFreeUseBible({ ...source, translation });

  expect(output.translation).toEqual({
    id: "sample",
    name: "Sample translation",
    language: "ara",
    direction: "rtl",
  });

  expect(output.metadata?.translation).toEqual(translation);

  source.translation = { ...source.translation, id: 7 } as never;
  expect(fromFreeUseBible(source).translation).toBeUndefined();
});

it("wraps words of Jesus in a descriptive span", () => {
  const source = fixture();

  const chapter = {
    ...source.chapter,
    content: [
      {
        type: "verse",
        number: 1,
        content: [{ text: "Title", descriptive: true, wordsOfJesus: true }],
      },
    ],
  };

  expect(fromFreeUseBible({ ...source, chapter }).blocks).toEqual([
    {
      kind: "para",
      verses: [
        {
          verse: 1,
          start: true,
          content: [
            {
              kind: "char",
              marker: "d",
              children: [{ kind: "wj", children: [{ kind: "text", text: "Title" }] }],
            },
          ],
        },
      ],
    },
  ]);
});

it("rejects a string descriptive flag at its source field", () => {
  const source = fixture();

  const chapter = {
    ...source.chapter,
    content: [{ type: "verse", number: 1, content: [{ text: "Title", descriptive: "yes" }] }],
  };

  expect(() => fromFreeUseBible({ ...source, chapter })).toThrowError(
    new SourceError("Expected a boolean", "$.chapter.content[0].content[0].descriptive"),
  );
});

it.each([
  [["only", { noteId: 0 }, "Son"], "only Son"],
  [["only", { noteId: 0 }, { text: "Son", wordsOfJesus: true }], "only Son"],
  [["only ", { noteId: 0 }, "Son"], "only Son"],
  [["only", { noteId: 0 }, " Son"], "only Son"],
  [["end", { noteId: 0 }], "end"],
  [[{ noteId: 0 }, "start"], "start"],
  [["line", { noteId: 0 }, { text: "next", poem: 1 }], "linenext"],
  [["only\t", { noteId: 0 }, "Son"], "only\tSon"],
  [["only", { noteId: 0 }, { text: "\nSon" }], "only\nSon"],
  [["only", { noteId: 0 }, ""], "only"],
])("restores the space a footnote marker replaces in %j", (content, text) => {
  const source = fixture();
  source.chapter.content = [{ type: "verse", number: 1, content }] as never;
  expect(verseText(fromFreeUseBible(source), 1)).toBe(text);
});

it.each([
  ["book", "$.book.id"],
  ["translation", "$.translation.id"],
] as const)("rejects an empty %s id at its source field", (field, path) => {
  const source = fixture();

  source[field].id = "";

  expect(() => fromFreeUseBible(source)).toThrowError(
    new SourceError("Expected a non-empty string", path),
  );
});

it("rejects a repeated verse number at the repeated item", () => {
  const source = fixture();

  const chapter = {
    ...source.chapter,
    content: [
      { type: "verse", number: 1, content: ["first"] },
      { type: "verse", number: 1, content: ["again"] },
    ],
  };

  expect(() => fromFreeUseBible({ ...source, chapter })).toThrowError(
    new SourceError("Duplicate verse number", "$.chapter.content[1].number"),
  );
});

describe("presentation spacing", () => {
  const verseContent = (passage: Passage, verse: number) =>
    selectVerses(passage, [verse])[0].flatMap((segment) => segment.content);

  const options = { noteSpacing: "presentation" } as const;

  it("emits one space after the note before Son in John 3:16", () => {
    const passage = fromFreeUseBible(john, undefined, options);
    const content = verseContent(passage, 16);
    const noteIndex = content.findIndex((node) => node.kind === "note");

    expect(content[noteIndex + 1]).toEqual({ kind: "space" });

    expect(content[noteIndex + 2]).toMatchObject({
      kind: "wj",
      children: [{ kind: "text", text: expect.stringMatching(/^Son/) }],
    });

    expect(verseText(passage, 16)).toContain("onlySon");
    expect(validatePassage(passage)).toEqual([]);
  });

  it("emits a space before the words of Jesus in John 3:3", () => {
    const passage = fromFreeUseBible(john, undefined, options);
    const content = verseContent(passage, 3);

    expect(content.slice(0, 3)).toEqual([
      { kind: "text", text: "Jesus replied," },
      { kind: "space" },
      { kind: "wj", children: [{ kind: "text", text: expect.stringMatching(/^“Truly/) }] },
    ]);

    expect(verseText(passage, 3)).toContain("replied,“Truly");
  });

  it("adds no presentation space before either poem line in Psalm 23:1", () => {
    const passage = fromFreeUseBible(psalm, undefined, options);
    const content = verseContent(passage, 1);

    expect(content.some((node) => node.kind === "space")).toBe(false);
    expect(selectVerses(passage, [1])[0]).toHaveLength(3);
    expect(validatePassage(passage)).toEqual([]);
  });

  it.each([
    [
      ["one", "two"],
      ["text", "text"],
    ],
    [
      ["one", { text: "two" }],
      ["text", "space", "text"],
    ],
    [
      ["one ", { text: "two" }],
      ["text", "text"],
    ],
    [
      ["one", { text: " two" }],
      ["text", "text"],
    ],
    [
      ["one", { noteId: 0 }, { text: "two", wordsOfJesus: true }],
      ["text", "note", "space", "wj"],
    ],
    [
      [{ noteId: 0 }, { text: "two" }],
      ["note", "text"],
    ],
    [
      ["one", { noteId: 0 }, "two"],
      ["text", "note", "space", "text"],
    ],
  ])("preserves whitespace and avoids duplicate spaces for %j", (content, kinds) => {
    const source = fixture();
    source.chapter.content = [{ type: "verse", number: 1, content }] as never;
    const passage = fromFreeUseBible(source, undefined, options);

    expect(selectVerses(passage, [1])[0][0].content.map((node) => node.kind)).toEqual(kinds);
  });

  it("keeps subtitle offset text literal and inserts presentation spaces", () => {
    const source = fixture();
    const content = ["one", { text: "two" }, { noteId: 0 }, { text: "three", wordsOfJesus: true }];

    source.chapter.content = [{ type: "hebrew_subtitle", content }] as never;
    const passage = fromFreeUseBible(source, undefined, options);

    expect(passage.blocks[0]).toMatchObject({
      kind: "heading",
      text: "onetwothree",
      content: [
        { kind: "text", text: "one" },
        { kind: "space" },
        { kind: "text", text: "two" },
        { kind: "note" },
        { kind: "space" },
        { kind: "wj" },
      ],
    });

    expect(validatePassage(passage)).toEqual([]);
  });

  it("keeps separator projection independent from presentation spacing", () => {
    const source = fixture();

    source.chapter.content = [
      {
        type: "verse",
        number: 1,
        content: ["one", { noteId: 0 }, "two", { text: "three", poem: 1 }],
      },
    ] as never;

    expect(verseText(fromFreeUseBible(source, undefined, options), 1)).toBe("onetwothree");

    expect(
      verseText(
        fromFreeUseBible(source, undefined, {
          ...options,
          separatorProjection: "simple",
        }),
        1,
      ),
    ).toBe("onetwo three");
  });

  it("rejects an unknown note-spacing policy at its option path", () => {
    expect(() =>
      fromFreeUseBible(fixture(), undefined, { noteSpacing: "spaces" } as never),
    ).toThrowError(
      new SourceError('Expected "restore" or "literal" or "presentation"', "$.options.noteSpacing"),
    );
  });
});

it("matches raw source text for every verse of every bundled standard Free Use Bible fixture", () => {
  type ChapterFixture = {
    chapter: {
      content: {
        type: string;
        number?: number;
        content?: (string | { text?: string })[];
      }[];
    };
  };

  const fixtures = import.meta.glob<ChapterFixture>(
    [
      "./__fixtures__/free-use-bible.json",
      "./__fixtures__/free-use-bible/*.json",
      "!**/*.simple.json",
    ],
    { eager: true, import: "default" },
  );

  expect(Object.keys(fixtures).length).toBeGreaterThan(0);

  for (const [path, source] of Object.entries(fixtures)) {
    const passage = fromFreeUseBible(source, undefined, { noteSpacing: "presentation" });

    for (const item of source.chapter.content) {
      if (item.type !== "verse" || item.number === undefined) continue;

      const rawText = (item.content ?? [])
        .map((part) => (typeof part === "string" ? part : (part.text ?? "")))
        .join("");

      expect(verseText(passage, item.number), `${path} verse ${item.number}`).toBe(rawText);
    }
  }
});
