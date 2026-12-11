// @vitest-environment happy-dom
import { fromFreeUseBible } from "@bible-atlas/bible-core/adapters/free-use-bible";
import { verseText } from "@bible-atlas/bible-core/passage";
import { act, runtime } from "../test/act.ts";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";
import type { ReactNode } from "react";
import john from "../../bible-core/src/adapters/__fixtures__/free-use-bible/bsb-jhn-3.json";
import psalm from "../../bible-core/src/adapters/__fixtures__/free-use-bible/bsb-psa-23.json";
import { BibleText } from "./passage.tsx";
import { expectVerseOffsets } from "./test-helpers.tsx";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

async function renderInto(host: HTMLElement, mode: "string" | "mounted", tree: ReactNode) {
  const root = mode === "mounted" ? createRoot(host) : undefined;
  if (root) await act(() => root.render(tree));
  else host.innerHTML = renderToString(tree);

  return root;
}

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
        it(`${mode} render keeps offsets (host note: ${hostNote})`, async () => {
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

          const root = await renderInto(host, mode, tree);

          try {
            expectVerseOffsets(host, passage, verses);
          } finally {
            if (root) await act(() => root.unmount());
            host.remove();
          }
        });
      }
    }

    if (name === "John 3") {
      it("John 3:16 highlights Son without the presentation space", () => {
        const host = document.createElement("div");
        const tree = <BibleText passage={passage} highlights={highlights} />;
        host.innerHTML = renderToString(tree);
        expect(son).toBeGreaterThan(0);
        expect(verseText(passage, 16)).toContain("onlySon");
        expect(host.querySelector('[data-hl-id="son"]')?.textContent).toBe("Son");
        expect(host.querySelector('[data-hl-id="son"] [data-bible-space]')).toBeNull();
      });

      it("default note links its trigger to a popover", () => {
        const host = document.createElement("div");
        host.innerHTML = renderToString(<BibleText passage={passage} />);
        const trigger = host.querySelector("[data-footnote]")!;
        const id = trigger.getAttribute("popovertarget");
        expect(id).toBeTruthy();
        expect(host.querySelector(`[id="${id}"][popover]`)).not.toBeNull();
      });

      it("host note is wrapped in data-bible-note", () => {
        const host = document.createElement("div");

        host.innerHTML = renderToString(
          <BibleText passage={passage} renderNote={() => <b>Host note text</b>} />,
        );

        expect(host.querySelector("[data-bible-note]")?.textContent).toBe("Host note text");
      });

      it("verse click reports the clicked segment", async () => {
        const host = document.createElement("div");
        const onVerseClick = vi.fn();

        const root = await renderInto(
          host,
          "mounted",
          <BibleText passage={passage} onVerseClick={onVerseClick} />,
        );

        const span = host.querySelector<HTMLElement>("[data-verse]")!;
        await act(() => span.click());
        expect(onVerseClick.mock.calls[0][0].verse).toBe(Number(span.dataset.verse));
        await act(() => root?.unmount());
      });

      it("segment attributes match the React snapshot", async () => {
        const host = document.createElement("div");
        await renderInto(host, "string", <BibleText passage={passage} highlights={highlights} />);

        const attributes = [...host.querySelectorAll("[data-verse]")].map((element) =>
          ["id", "data-verse", "data-verses", "data-offset"]
            .map((attribute) => element.getAttribute(attribute))
            .join("|"),
        );

        await expect(JSON.stringify(attributes, null, 2) + "\n").toMatchFileSnapshot(
          "./__snapshots__/segment-attributes.json",
        );
      });
    }
  });
}
