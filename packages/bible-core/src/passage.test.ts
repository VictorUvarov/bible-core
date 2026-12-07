import { describe, expect, it } from "vite-plus/test";
import { decorate, inlineText, type Inline } from "./passage.ts";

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
