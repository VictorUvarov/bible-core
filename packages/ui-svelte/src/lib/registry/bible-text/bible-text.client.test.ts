// @vitest-environment happy-dom
import { mount, unmount, flushSync } from "svelte";
import { expect, it } from "vite-plus/test";
import { expectVerseOffsets, selectionText } from "./test-helpers.js";
import Fixture from "./__fixtures__/mounted-text.svelte";
import { passage } from "$lib/demo/passage.js";

// Client snapshots exclude footnote triggers from the selection text.
const excluded = "[data-verse-number], [data-footnote]";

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
        text: selectionText(node, excluded),
      }));

    const before = snapshot();
    expect(host.querySelector(".wj")).not.toBeNull();
    expect(host.querySelector("mark")).not.toBeNull();
    expect(host.querySelector("button[data-footnote]")).not.toBeNull();

    expect(host.querySelectorAll("a[data-entity-link]")).toHaveLength(1);

    expectVerseOffsets(
      host,
      passage,
      [...new Set(before.map((segment) => segment.verse))],
      excluded,
    );

    for (const links of [false, true]) {
      flushSync(() => host.querySelector<HTMLButtonElement>("button[data-toggle]")!.click());
      expect(host.querySelectorAll("a[data-entity-link]")).toHaveLength(links ? 1 : 0);
      for (const node of initial) expect(host.contains(node)).toBe(true);
      const segments = snapshot();
      expect(segments).toEqual(before);

      expectVerseOffsets(
        host,
        passage,
        [...new Set(segments.map((segment) => segment.verse))],
        excluded,
      );
    }
  } finally {
    await unmount(component);
    host.remove();
  }
});
