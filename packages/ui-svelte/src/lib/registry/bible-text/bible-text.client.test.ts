// @vitest-environment happy-dom
import { verseText } from "@bible-atlas/bible-core/passage";
import { mount, unmount, flushSync } from "svelte";
import { expect, it } from "vite-plus/test";
import Fixture from "./__fixtures__/mounted-text.svelte";
import { passage } from "$lib/demo/passage.js";

function selectionText(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let text = "";

  while (walker.nextNode()) {
    if (!walker.currentNode.parentElement?.closest("[data-verse-number], [data-footnote]"))
      text += walker.currentNode.textContent;
  }

  return text;
}

it("retains unaffected nodes and exact text and UTF-16 offsets when links toggle", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const component = mount(Fixture, { target: host });
  flushSync();

  try {
    const initial = [...host.querySelectorAll("[data-verse], mark, button[data-footnote]")];

    const snapshot = () =>
      [...host.querySelectorAll("[data-verse]")].map((node) => ({
        verse: Number(node.getAttribute("data-verse")),
        offset: Number(node.getAttribute("data-offset")),
        text: selectionText(node),
      }));

    const before = snapshot();
    expect(host.querySelector(".wj")).not.toBeNull();
    expect(host.querySelector("mark")).not.toBeNull();
    expect(host.querySelector("button[data-footnote]")).not.toBeNull();

    for (const links of [true, false, true]) {
      if (Boolean(host.querySelector("a[data-entity-link]")) !== links)
        flushSync(() => host.querySelector<HTMLButtonElement>("button[data-toggle]")!.click());
      expect(host.querySelectorAll("a[data-entity-link]")).toHaveLength(links ? 1 : 0);
      for (const node of initial) expect(host.contains(node)).toBe(true);
      const segments = snapshot();
      expect(segments).toEqual(before);

      for (const verse of new Set(segments.map((segment) => segment.verse))) {
        let offset = 0;
        const expected = verseText(passage, verse);

        for (const segment of segments.filter((segment) => segment.verse === verse)) {
          expect(segment.offset).toBe(offset);
          expect(segment.text).toBe(expected.slice(offset, offset + segment.text.length));
          offset += segment.text.length;
        }

        expect(offset).toBe(expected.length);
      }
    }
  } finally {
    await unmount(component);
    host.remove();
  }
});
