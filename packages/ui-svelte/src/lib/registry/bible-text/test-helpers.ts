import { verseText, type Passage } from "@bible-atlas/bible-core/passage";
import { expect } from "vite-plus/test";

// Walk text nodes like selection consumers. By default, only verse-number anchors are excluded:
// any whitespace or footnote text leaking into a verse must fail the invariant.
export function selectionText(
  element: { ownerDocument: unknown },
  excluded = "a[data-verse-number]",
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
  verses: readonly number[] = [11, 13, 14, 15],
  excluded = "a[data-verse-number]",
): void {
  for (const verse of verses) {
    const expected = verseText(passage, verse);
    const segments = [...root.querySelectorAll(`[data-verse="${verse}"]`)];
    expect(segments.length).toBeGreaterThan(0);
    let offset = 0;

    for (const span of segments) {
      const text = selectionText(span, excluded);
      expect(Number(span.getAttribute("data-offset"))).toBe(offset);
      expect(text).toBe(expected.slice(offset, offset + text.length));
      offset += text.length;
    }

    expect(segments.map((span) => selectionText(span, excluded)).join("")).toBe(expected);
    expect(offset).toBe(expected.length);
  }
}
