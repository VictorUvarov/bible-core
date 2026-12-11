import { fromUsj } from "@bible-atlas/bible-core/adapters/usj";
import { decoratePassage, inlineText, verseText } from "@bible-atlas/bible-core/passage";
import { Window } from "happy-dom";
import { renderToString } from "react-dom/server";
import type { ReactNode } from "react";
import type { Passage } from "@bible-atlas/bible-core/passage";
import { afterEach, expect } from "vite-plus/test";
import type { BibleHighlight } from "./types.ts";

export const fixtureVerses = [11, 13, 14, 15] as const;

export function fixture() {
  const passage = fromUsj({
    type: "USJ",
    content: [
      { type: "book", code: "GEN" },
      { type: "chapter", number: 1 },
      { type: "para", marker: "s1", content: ["An invented sky"] },
      {
        type: "para",
        marker: "p",
        content: [
          { type: "verse", number: "11-12" },
          "Amber ",
          { type: "char", marker: "it", content: ["bright "] },
          { type: "char", marker: "nd", content: ["lanterns "] },
          { type: "char", marker: "wj", content: ["glow"] },
          {
            type: "note",
            marker: "f",
            content: [{ type: "char", marker: "it", content: ["Fictional lantern note."] }],
          },
          ".",
          { type: "verse", number: 13 },
          "A path ",
        ],
      },
      { type: "para", marker: "p", content: ["continues."] },
      { type: "para", marker: "q1", content: [{ type: "verse", number: 14 }, "Paper 🌙 birds "] },
      { type: "para", marker: "q2", content: ["cross silver "] },
      { type: "para", marker: "q3", content: ["hills."] },
      {
        type: "table",
        content: [
          {
            type: "row",
            content: [
              {
                type: "cell",
                marker: "tc1",
                colspan: 2,
                content: [{ type: "verse", number: 15 }, "Copper clouds"],
              },
            ],
          },
        ],
      },
    ],
  });

  const first = passage.blocks[1];

  if (first.kind !== "para") throw new Error("Expected fixture paragraph");
  const content = first.verses[0].content;

  // USJ has no entity-link or inline-break mapping; enrich the converted passage.
  content.push(
    { kind: "link", href: "/places/garden", children: [{ kind: "text", text: " Garden" }] },
    { kind: "break" },
    { kind: "text", text: " End 🌙" },
  );

  passage.blocks.push({ kind: "lineBreak" });
  const note = content.find((node) => node.kind === "note");

  if (!note || note.kind !== "note") throw new Error("Expected fixture note");

  const highlights = new Map<number, BibleHighlight[]>([
    [
      11,
      [
        {
          id: "lantern",
          start: 0,
          end: verseText(passage, 11).length,
          color: "gold",
          hasNote: true,
        },
        { id: "overlap", start: 8, end: 24 },
      ],
    ],
    [14, [{ id: "crossing", start: 8, end: 18 }]],
  ]);

  return { passage, content, note, highlights, verses: fixtureVerses };
}

const windows: Window[] = [];

export function parse(html: string) {
  const window = new Window();
  windows.push(window);
  window.document.body.innerHTML = html;

  return window.document;
}

afterEach(async () => {
  await Promise.all(windows.splice(0).map((window) => window.happyDOM.close()));
});

// Collect offset text, excluding presentation-only descendants.
export const OFFSET_EXCLUDED = "[data-verse-number], [data-bible-note], [data-bible-space]";

export function selectionText(
  element: { ownerDocument: unknown },
  excluded = OFFSET_EXCLUDED,
): string {
  const document = element.ownerDocument as Document;

  const walker = document.createTreeWalker(
    element as Node,
    document.defaultView!.NodeFilter.SHOW_TEXT,
  );

  let text = "";
  let node = walker.nextNode();

  while (node) {
    if (!node.parentElement?.closest(excluded)) text += node.textContent;
    node = walker.nextNode();
  }

  return text;
}

export function expectVerseOffsets(
  root: {
    querySelectorAll(
      selectors: string,
    ): Iterable<{ getAttribute(name: string): string | null; ownerDocument: unknown }>;
  },
  passage: Passage,
  verses: readonly number[] = fixtureVerses,
): void {
  const coreSegments = decoratePassage(passage, new Map()).blocks.flatMap((block) =>
    block.kind === "para" || block.kind === "poetry"
      ? block.verses
      : block.kind === "table"
        ? block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.verses))
        : [],
  );

  for (const verse of verses) {
    const expected = verseText(passage, verse);
    const segments = [...root.querySelectorAll(`[data-verse="${verse}"]`)];
    expect(segments.length).toBeGreaterThan(0);
    const expectedSegments = coreSegments.filter((segment) => segment.verse === verse);
    expect(segments).toHaveLength(expectedSegments.length);
    let offset = 0;

    for (const [index, span] of segments.entries()) {
      const text = selectionText(span);
      expect(Number(span.getAttribute("data-offset"))).toBe(expectedSegments[index].offset);
      expect(text).toBe(inlineText(expectedSegments[index].content));
      expect(Number(span.getAttribute("data-offset"))).toBe(offset);
      expect(text).toBe(expected.slice(offset, offset + text.length));
      offset += text.length;
    }

    expect(segments.map((segment) => selectionText(segment)).join("")).toBe(expected);
    expect(offset).toBe(expected.length);
  }
}

export function renderDocument(children: ReactNode) {
  return parse(renderToString(children));
}
