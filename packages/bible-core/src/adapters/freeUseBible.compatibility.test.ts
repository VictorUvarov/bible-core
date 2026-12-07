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

const segments = (passage: Passage) =>
  passage.blocks.flatMap((block) =>
    block.kind === "para" || block.kind === "poetry" ? block.verses : [],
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
    try {
      fromFreeUseBible(synthetic, undefined, options as FreeUseBibleOptions);

      throw new Error("expected SourceError");
    } catch (error) {
      expect(error).toBeInstanceOf(SourceError);
      expect((error as SourceError).path).toBe(path);
    }
  });
});

it.each([
  ["BSB John 3", john, johnSimple],
  ["BSB Psalm 23", psalm, psalmSimple],
  ["BSB Luke 2", luke, lukeSimple],
  ["Arabic Psalm 23", arabic, arabicSimple],
  ["Tamil Genesis 1", tamil, tamilSimple],
  ["Ukrainian Genesis 25", ukrainian, ukrainianSimple],
])("preserves defaults and matches the explicit newline oracle for %s", (_, input, oracle) => {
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

  for (const item of oracle.chapter.content) {
    if (item.type !== "verse" || !("number" in item)) continue;
    // Only the independent provider oracle is normalized. Actual output is compared exactly.
    expect(verseText(defaults, item.number)).toBe(item.text.replaceAll("\n", ""));
    expect(verseText(projected, item.number)).toBe(item.text.replaceAll("\n", " "));
  }

  expect(input).toEqual(before);
});

describe.each(modes)("Psalm 23 with %j", (options) => {
  it("compares every complete verse exactly and retains every block", () => {
    const passage = fromFreeUseBible(psalm, undefined, options);
    const separator = options.separatorProjection === "simple" ? " " : "";

    for (const item of psalmSimple.chapter.content) {
      if (item.type === "verse" && "number" in item)
        expect(verseText(passage, item.number)).toBe(item.text.replaceAll("\n", separator));
    }

    const shape = (value: Passage) =>
      value.blocks.map((block) =>
        block.kind === "para" || block.kind === "poetry"
          ? { ...block, verses: block.verses.map(({ content: _content, ...segment }) => segment) }
          : block,
      );

    expect(shape(passage)).toEqual(shape(fromFreeUseBible(psalm)));

    if (separator) {
      expect(verseText(passage, 1)).toContain("shepherd; I");
      expect(verseText(passage, 3)).toContain("righteousness for");
    }

    const offset = separator ? 40 : 39;
    expect(verseText(passage, 2).indexOf("He leads")).toBe(offset);

    const decorated = decoratePassage(
      passage,
      new Map([[2, [{ start: offset, end: offset + 8 }]]]),
    );

    const second = decorated.blocks
      .flatMap((block) => (block.kind === "para" || block.kind === "poetry" ? block.verses : []))
      .filter((segment) => segment.verse === 2);

    expect(second.map((segment) => segment.offset)).toEqual([0, offset]);

    expect(second[1]?.content[0]).toMatchObject({
      kind: "text",
      text: "He leads",
      annotations: [{ start: offset, end: offset + 8 }],
    });

    // Every continuation offset includes explicit separator text from preceding blocks.
    for (const verse of [1, 3, 4, 5, 6]) {
      let end = 0;

      for (const segment of decorated.blocks
        .flatMap((block) => (block.kind === "para" || block.kind === "poetry" ? block.verses : []))
        .filter((segment) => segment.verse === verse)) {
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

    expect(
      positions(
        segments(passage)
          .filter((s) => s.verse === verse)
          .flatMap((s) => s.content),
      ).notes,
    ).toEqual([noteOffset]);

    const suffixStart = noteOffset + (literal ? 0 : 1);

    const decorated = decoratePassage(
      passage,
      new Map([[verse, [{ start: suffixStart, end: text.length }]]]),
    );

    const content = decorated.blocks
      .flatMap((block) => (block.kind === "para" || block.kind === "poetry" ? block.verses : []))
      .find((segment) => segment.verse === verse)?.content;

    expect(content?.at(-1)).toMatchObject({
      kind: "text",
      text: text.slice(suffixStart),
      annotations: [{ start: suffixStart, end: text.length }],
    });
  }

  if (literal) {
    expect(tamilText).toContain("அசைவாடிக்கொண்டிருந்தார்");
    expect(ukrainianText).toContain("Єдом.");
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
  const content = segments(passage).flatMap((s) => s.content);
  expect(verseText(passage, 1)).toBe(expected);
  const shift = restored ? 1 : 0;

  const expectedPositions = {
    notes: [3, 3, 7 + shift, 9 + 2 * shift, 14 + 2 * shift, 20 + 2 * shift],
    wj: [
      { start: 0, end: 3, text: "😀அ" },
      { start: 3 + shift, end: 7 + shift, text: "Єдом" },
      { start: 9 + 2 * shift, end: 14 + 2 * shift, text: "தமிழ்" },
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

  expect(positions(segments(passage).flatMap((s) => s.content)).wj).toEqual([
    { start: 0, end: 2, text: "😀" },
    { start: 2 + gap.length, end: 7 + gap.length, text: "தமிழ்" },
    { start: 7 + 2 * gap.length, end: 11 + 2 * gap.length, text: "Єдом" },
  ]);

  expect(passage.blocks.filter((b) => b.kind === "poetry")).toHaveLength(3);

  expect(
    segments(passage)
      .flatMap((s) => s.content)
      .filter((n) => n.kind === "break"),
  ).toHaveLength(2);
});
