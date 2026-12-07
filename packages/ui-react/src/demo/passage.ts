import { fromUsj } from "@bible-atlas/bible-core/adapters/usj";
import type { BibleHighlight } from "../registry/bible-text/types";

export const passage = fromUsj({
  type: "USJ",
  content: [
    { type: "book", code: "GEN" },
    { type: "chapter", number: 1 },
    { type: "para", marker: "s1", content: ["An invented landscape"] },
    {
      type: "para",
      marker: "p",
      content: [
        { type: "verse", number: "11-12" },
        "Amber lanterns drift ",
        { type: "char", marker: "wj", content: ["across the garden"] },
        { type: "note", marker: "f", content: ["A fictional note."] },
        ".",
      ],
    },
    {
      type: "para",
      marker: "q1",
      content: [{ type: "verse", number: 13 }, "Paper 🌙 birds ascend, "],
    },
    { type: "para", marker: "q2", content: ["silver shadows bend, "] },
    { type: "para", marker: "q1", content: ["and every story ends."] },
    { type: "para", marker: "p", content: [{ type: "verse", number: 14 }, "A small path "] },
    { type: "para", marker: "p", content: ["continues beyond the hill."] },
    {
      type: "table",
      content: [
        {
          type: "table:row",
          content: [
            {
              type: "table:cell",
              marker: "tc1",
              content: [{ type: "verse", number: 15 }, "Copper"],
            },
            {
              type: "table:cell",
              marker: "tc2",
              content: [{ type: "verse", number: 16 }, "Clouds"],
            },
          ],
        },
      ],
    },
  ],
});
// USJ has no entity-link mapping; enrich the converted passage with a model link.
const first = passage.blocks.find((block) => block.kind === "para");
export const singleVerse = first?.kind === "para" ? first.verses[0].content : undefined;
if (singleVerse)
  singleVerse.push({
    kind: "link",
    href: "/places/garden",
    children: [{ kind: "text", text: " Garden" }],
  });
export const highlights = new Map<number, BibleHighlight[]>([
  [
    13,
    [
      { id: "crossing", start: 8, end: 28, color: "yellow" },
      { id: "overlap", start: 15, end: 33, hasNote: true },
    ],
  ],
]);
export const noteHighlightId = "overlap";
