// @vitest-environment happy-dom
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { verseText } from "@bible-atlas/bible-core/passage";
import { act, runtime } from "../test/act.ts";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";
import john from "../../bible-core/src/adapters/__fixtures__/free-use-bible/bsb-jhn-3.json";
import psalm from "../../bible-core/src/adapters/__fixtures__/free-use-bible/bsb-psa-23.json";
import { BibleText } from "./passage.tsx";
import { expectVerseOffsets } from "./test-helpers.tsx";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

for (const [name, source] of [
  ["John 3", john],
  ["Psalm 23", psalm],
] as const) {
  const passage = fromFreeUseBible(source, undefined, { noteSpacing: "presentation" });
  const son = name === "John 3" ? verseText(passage, 16).indexOf("Son") : -1;
  const highlights = new Map([[16, [{ id: "son", start: son, end: son + 3 }]]]);

  const verses = [
    ...new Set(
      passage.blocks.flatMap((block) =>
        block.kind === "para" || block.kind === "poetry"
          ? block.verses.map((segment) => segment.verse)
          : [],
      ),
    ),
  ];

  describe(`${runtime} / ${name}`, () => {
    for (const mode of ["string", "mounted"] as const) {
      for (const hostNote of [false, true]) {
        it(`${runtime} ${mode === "string" ? "string render" : "mounted interaction"} / Notes and presentation spaces / Host note with text / Highlight after a note (${mode}, host=${hostNote})`, async () => {
          const host = document.createElement("div");
          document.body.append(host);
          const onVerseClick = vi.fn();

          const tree = (
            <BibleText
              passage={passage}
              highlights={highlights}
              renderNote={hostNote ? () => <b>Host note text</b> : undefined}
              onVerseClick={onVerseClick}
            />
          );

          const root = mode === "mounted" ? createRoot(host) : undefined;

          try {
            if (root) await act(() => root.render(tree));
            else host.innerHTML = renderToString(tree);
            expectVerseOffsets(host, passage, verses);

            const attributes = [...host.querySelectorAll("[data-verse]")].map((element) =>
              ["id", "data-verse", "data-verses", "data-offset"]
                .map((name) => element.getAttribute(name))
                .join("|"),
            );

            if (name === "John 3" && mode === "string" && !hostNote)
              await expect(JSON.stringify(attributes, null, 2) + "\n").toMatchFileSnapshot(
                "./__snapshots__/segment-attributes.json",
              );

            if (name === "John 3") {
              expect(son).toBeGreaterThan(0);
              expect(verseText(passage, 16)).toContain("onlySon");
              expect(host.querySelector('[data-hl-id="son"]')?.textContent).toBe("Son");
              expect(host.querySelector('[data-hl-id="son"] [data-bible-space]')).toBeNull();
              expect(host.querySelectorAll("[data-bible-space]").length).toBeGreaterThan(0);
            }

            if (hostNote)
              expect(host.querySelector("[data-bible-note]")?.textContent).toBe("Host note text");
            else {
              const trigger = host.querySelector("[data-footnote]")!;
              const id = trigger.getAttribute("popovertarget");
              expect(id).toBeTruthy();
              expect(host.querySelector(`[id="${id}"][popover]`)).not.toBeNull();
            }

            if (root) {
              const span = host.querySelector<HTMLElement>("[data-verse]")!;
              await act(() => span.click());
              expect(onVerseClick).toHaveBeenCalledTimes(1);
              expect(onVerseClick.mock.calls[0][0].verse).toBe(Number(span.dataset.verse));
            }
          } finally {
            if (root) await act(() => root.unmount());
            host.remove();
          }
        });
      }
    }
  });
}
