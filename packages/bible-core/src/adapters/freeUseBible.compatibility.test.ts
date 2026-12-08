import { describe, expect, it } from "vite-plus/test";
import {
  decoratePassage,
  inlineText,
  SourceError,
  validatePassage,
  verseText,
  type FreeUseBibleOptions,
  type Inline,
  type Passage,
  type DecoratedPassage,
  type DecoratedVerseSegment,
  type VerseSegment,
} from "../index.ts";
import { fromFreeUseBible } from "./freeUseBible.ts";
import synthetic from "./__fixtures__/free-use-bible.json";
import psalm from "./__fixtures__/free-use-bible/bsb-psa-23.json";
import psalmSimple from "./__fixtures__/free-use-bible/bsb-psa-23.simple.json";
import john from "./__fixtures__/free-use-bible/bsb-jhn-3.json";
import johnSimple from "./__fixtures__/free-use-bible/bsb-jhn-3.simple.json";
import luke from "./__fixtures__/free-use-bible/bsb-luk-2.json";
import lukeSimple from "./__fixtures__/free-use-bible/bsb-luk-2.simple.json";
import arabic from "./__fixtures__/free-use-bible/arb-vdv-psa-23.json";
import arabicSimple from "./__fixtures__/free-use-bible/arb-vdv-psa-23.simple.json";
import tamil from "./__fixtures__/free-use-bible/tam-irv-gen-1.json";
import tamilSimple from "./__fixtures__/free-use-bible/tam-irv-gen-1.simple.json";
import ukrainian from "./__fixtures__/free-use-bible/ukr-pan-gen-25.json";
import ukrainianSimple from "./__fixtures__/free-use-bible/ukr-pan-gen-25.simple.json";

const modes: FreeUseBibleOptions[] = [
  {},
  { noteSpacing: "literal" },
  { separatorProjection: "simple" },
  { separatorProjection: "simple", noteSpacing: "literal" },
];

function verseSegments<T>(passage: DecoratedPassage<T>, verse?: number): DecoratedVerseSegment<T>[];
function verseSegments(passage: Passage, verse?: number): VerseSegment[];

function verseSegments(passage: Passage | DecoratedPassage<unknown>, verse?: number) {
  return (passage.blocks as readonly { kind: string; verses?: readonly { verse: number }[] }[])
    .flatMap((block) =>
      block.kind === "para" || block.kind === "poetry" ? (block.verses ?? []) : [],
    )
    .filter((segment) => verse === undefined || segment.verse === verse);
}

type SimpleChapter = {
  chapter: { content: readonly { type: string; number?: number; text?: string }[] };
};

/** Each oracle verse's simple-format text, with provider newlines replaced by `separator`. */
function oracleVerses(oracle: SimpleChapter, separator: string): Map<number, string> {
  return new Map(
    oracle.chapter.content.flatMap((item) =>
      item.type === "verse" && item.number !== undefined && item.text !== undefined
        ? [[item.number, item.text.replaceAll("\n", separator)] as const]
        : [],
    ),
  );
}

const blockShape = (value: Passage) =>
  value.blocks.map((block) =>
    block.kind === "para" || block.kind === "poetry"
      ? { ...block, verses: block.verses.map(({ content: _content, ...segment }) => segment) }
      : block,
  );

/** Measure markers in the actual inline tree, excluding zero-width notes and breaks. */
function positions(content: readonly Inline[]) {
  let offset = 0;
  const notes: number[] = [];
  const wj: { start: number; end: number; text: string }[] = [];

  function walk(nodes: readonly Inline[]) {
    for (const node of nodes) {
      if (node.kind === "text") offset += node.text.length;
      else if (node.kind === "note") notes.push(offset);
      else if ("children" in node) {
        const start = offset;
        walk(node.children);
        if (node.kind === "wj") wj.push({ start, end: offset, text: inlineText(node.children) });
      }
    }
  }

  walk(content);

  return { notes, wj };
}

describe("Free Use Bible option validation", () => {
  it.each([
    [null, "$.options"],
    [[], "$.options"],
    [{ separatorProjection: "invalid" }, "$.options.separatorProjection"],
    [{ noteSpacing: "invalid" }, "$.options.noteSpacing"],
  ])("rejects invalid options %j at %s", (options, path) => {
    const convert = () => fromFreeUseBible(synthetic, undefined, options as FreeUseBibleOptions);
    expect(convert).toThrow(SourceError);
    expect(convert).toThrow(expect.objectContaining({ path }));
  });
});

it.each([
  ["BSB John 3", john, johnSimple],
  ["BSB Psalm 23", psalm, psalmSimple],
  ["BSB Luke 2", luke, lukeSimple],
  ["Arabic Psalm 23", arabic, arabicSimple],
  ["Tamil Genesis 1", tamil, tamilSimple],
  ["Ukrainian Genesis 25", ukrainian, ukrainianSimple],
])(
  "keeps default output for omitted or explicit defaults and matches the space-separated oracle for %s",
  (_, input, oracle) => {
    const before = structuredClone(input);
    const defaults = fromFreeUseBible(input);
    expect(fromFreeUseBible(input, undefined, {})).toEqual(defaults);

    expect(
      fromFreeUseBible(input, undefined, {
        separatorProjection: "none",
        noteSpacing: "restore",
      }),
    ).toEqual(defaults);

    const projected = fromFreeUseBible(input, undefined, { separatorProjection: "simple" });
    expect(validatePassage(projected)).toEqual([]);

    for (const [verse, text] of oracleVerses(oracle as SimpleChapter, " "))
      expect(verseText(projected, verse)).toBe(text);

    expect(input).toEqual(before);
  },
);

describe.each(modes)("Psalm 23 with %j", (options) => {
  const passage = fromFreeUseBible(psalm, undefined, options);
  const separator = options.separatorProjection === "simple" ? " " : "";

  it("matches every verse against the oracle and keeps the default block shape", () => {
    for (const [verse, text] of oracleVerses(psalmSimple as SimpleChapter, separator))
      expect(verseText(passage, verse)).toBe(text);
    expect(blockShape(passage)).toEqual(blockShape(fromFreeUseBible(psalm)));
  });

  it("places 'He leads' at the mode's offset in verse 2 and annotates it there", () => {
    const offset = separator ? 40 : 39;
    expect(verseText(passage, 2).indexOf("He leads")).toBe(offset);

    const decorated = decoratePassage(
      passage,
      new Map([[2, [{ start: offset, end: offset + 8 }]]]),
    );

    const second = verseSegments(decorated, 2);

    expect(second.map((segment) => segment.offset)).toEqual([0, offset]);

    expect(second[1]?.content[0]).toMatchObject({
      kind: "text",
      text: "He leads",
      annotations: [{ start: offset, end: offset + 8 }],
    });
  });

  it("starts each continuation segment at the running verse offset", () => {
    const decorated = decoratePassage(passage, new Map());

    for (const verse of [1, 3, 4, 5, 6]) {
      let end = 0;

      for (const segment of verseSegments(decorated, verse)) {
        expect(segment.offset).toBe(end);
        end += inlineText(segment.content).length;
      }

      expect(end).toBe(verseText(passage, verse).length);
    }
  });
});

it.each(modes)("preserves exact multilingual text and note offsets with %j", (options) => {
  const literal = options.noteSpacing === "literal";

  const tamilText =
    "பூமியானது. ஒழுங்கற்றதாகவும் வெறுமையாகவும் இருந்தது; ஆழத்தின்மேல் இருள் இருந்தது; தேவ ஆவியானவர் தண்ணீரின்மேல் அசைவாடிக்" +
    (literal ? "" : " ") +
    "கொண்டிருந்தார்.";

  const ukrainianText =
    "І каже Езав Якову: Нагодуй мене вареним сочивом сим червоним; бо я знемігся. Тим і дано прізвище йому Єдом" +
    (literal ? "" : " ") +
    ".";

  for (const [input, verse, text, noteOffset] of [
    [tamil, 2, tamilText, 118],
    [ukrainian, 30, ukrainianText, 106],
  ] as const) {
    const passage = fromFreeUseBible(input, undefined, options);
    expect(verseText(passage, verse)).toBe(text);

    expect(positions(verseSegments(passage, verse).flatMap((s) => s.content)).notes).toEqual([
      noteOffset,
    ]);

    const suffixStart = noteOffset + (literal ? 0 : 1);

    const decorated = decoratePassage(
      passage,
      new Map([[verse, [{ start: suffixStart, end: text.length }]]]),
    );

    const content = verseSegments(decorated, verse)[0]?.content;

    expect(content?.at(-1)).toMatchObject({
      kind: "text",
      text: text.slice(suffixStart),
      annotations: [{ start: suffixStart, end: text.length }],
    });
  }
});

it.each(modes)("keeps note adjacency, subtitles, wj and UTF-16 positions with %j", (options) => {
  const parts = [
    { text: "😀அ", wordsOfJesus: true },
    { noteId: 0 },
    { noteId: 1 },
    { text: "Єдом", wordsOfJesus: true },
    { noteId: 0 },
    ". ",
    { noteId: 1 },
    { text: "தமிழ்", wordsOfJesus: true },
    { noteId: 0 },
    " хвіст",
    { noteId: 1 },
  ];

  const source = {
    ...synthetic,
    chapter: {
      ...synthetic.chapter,
      content: [
        { type: "hebrew_subtitle", content: parts },
        { type: "verse", number: 1, content: parts },
      ],
    },
  };

  const restored = options.noteSpacing !== "literal";
  const expected = "😀அ" + (restored ? " " : "") + "Єдом" + (restored ? " " : "") + ". தமிழ் хвіст";
  const passage = fromFreeUseBible(source, undefined, options);
  const content = verseSegments(passage).flatMap((s) => s.content);
  expect(verseText(passage, 1)).toBe(expected);

  const expectedPositions = restored
    ? {
        notes: [3, 3, 8, 11, 16, 22],
        wj: [
          { start: 0, end: 3, text: "😀அ" },
          { start: 4, end: 8, text: "Єдом" },
          { start: 11, end: 16, text: "தமிழ்" },
        ],
      }
    : {
        notes: [3, 3, 7, 9, 14, 20],
        wj: [
          { start: 0, end: 3, text: "😀அ" },
          { start: 3, end: 7, text: "Єдом" },
          { start: 9, end: 14, text: "தமிழ்" },
        ],
      };

  expect(positions(content)).toEqual(expectedPositions);
  const heading = passage.blocks[0];
  expect(heading).toMatchObject({ kind: "heading", text: expected });
  if (heading?.kind !== "heading") throw new Error("Expected subtitle");
  expect(positions(heading.content ?? [])).toEqual(expectedPositions);
});

it.each(modes)("projects each structural boundary once and retains wj spans with %j", (options) => {
  const source = {
    ...synthetic,
    chapter: {
      ...synthetic.chapter,
      content: [
        {
          type: "verse",
          number: 1,
          content: [
            { text: "😀", wordsOfJesus: true },
            { lineBreak: true, paragraph: "p" },
            { text: "தமிழ்", poem: 1, wordsOfJesus: true },
            { lineBreak: true },
            { text: "Єдом", poem: 2, wordsOfJesus: true },
            { lineBreak: true },
            " tail ",
            { text: "end", poem: 1 },
          ],
        },
      ],
    },
  };

  const passage = fromFreeUseBible(source, undefined, options);
  const gap = options.separatorProjection === "simple" ? " " : "";
  expect(verseText(passage, 1)).toBe(`😀${gap}தமிழ்${gap}Єдом tail end`);

  const expectedWj = gap
    ? [
        { start: 0, end: 2, text: "😀" },
        { start: 3, end: 8, text: "தமிழ்" },
        { start: 9, end: 13, text: "Єдом" },
      ]
    : [
        { start: 0, end: 2, text: "😀" },
        { start: 2, end: 7, text: "தமிழ்" },
        { start: 7, end: 11, text: "Єдом" },
      ];

  expect(positions(verseSegments(passage).flatMap((s) => s.content)).wj).toEqual(expectedWj);

  expect(passage.blocks.filter((b) => b.kind === "poetry")).toHaveLength(3);

  expect(
    verseSegments(passage)
      .flatMap((s) => s.content)
      .filter((n) => n.kind === "break"),
  ).toHaveLength(2);
});
