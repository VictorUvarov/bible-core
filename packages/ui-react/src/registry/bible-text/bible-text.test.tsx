import { verseText } from "@bible-atlas/bible-core/passage";
import { describe, expect, it } from "vite-plus/test";
import { BibleFootnote } from "./bible-footnote";
import { BibleInlines, BibleText } from "./bible-text";
import {
  expectVerseOffsets,
  fixture,
  fixtureVerses,
  renderDocument,
  selectionText,
} from "./test-helpers";
import type { BibleHighlight, BibleTextProps } from "@/components/types";
import { passage as demoPassage } from "../../demo/passage";

function renderPassage(options: Partial<BibleTextProps<BibleHighlight>> = {}) {
  const data = fixture();

  const document = renderDocument(
    <BibleText passage={data.passage} highlights={data.highlights} {...options} />,
  );

  return { ...data, document };
}

describe("BibleText", () => {
  it("keeps the registry's exact words-of-Jesus markup and demo offsets", () => {
    const document = renderDocument(<BibleText passage={demoPassage} />);
    expect(document.querySelector('article[data-slot="bible-text"]')).not.toBeNull();

    expect([...document.querySelectorAll(".wj")].map((node) => node.outerHTML)).toEqual([
      '<span class="wj">across the garden</span>',
    ]);

    const poetry = [...document.querySelectorAll('[data-verse="13"]')];

    expect(poetry.map((segment) => selectionText(segment))).toEqual([
      "Paper 🌙 birds ascend, ",
      "silver shadows bend, ",
      "and every story ends.",
    ]);

    expect(poetry.map((node) => Number(node.getAttribute("data-offset")))).toEqual([
      0,
      "Paper 🌙 birds ascend, ".length,
      "Paper 🌙 birds ascend, silver shadows bend, ".length,
    ]);
  });

  it("supports a parallel pv column while keeping default #vN hrefs", () => {
    const { document } = renderPassage({ idPrefix: "pv" });
    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    const parallel = document.querySelector("article")!;

    expect([...parallel.querySelectorAll("span[id]")].map((span) => span.id)).toEqual([
      "pv11",
      "pv13",
      "pv14",
      "pv15",
    ]);

    for (const verse of fixtureVerses) {
      expect(parallel.querySelector(`#pv${verse} [data-verse-number]`)?.getAttribute("href")).toBe(
        `#v${verse}`,
      );
    }
  });

  it("keeps fixture offsets through the registry wrapper", () => {
    const { passage, document } = renderPassage();
    expectVerseOffsets(document, passage);
  });

  it("keeps default Popover note text outside the verse", () => {
    const { document } = renderPassage();
    const decorated = document.querySelector("#v11")!;
    expect(decorated.querySelector("button[aria-label='Footnote']")).not.toBeNull();
    expect(decorated.textContent).not.toContain("Fictional lantern note.");
  });

  it("uses host labels and verse hrefs", () => {
    const { document } = renderPassage({
      verseLabel: (segment) => `Range ${segment.verse}`,
      verseAriaLabel: (label) => `Read ${label}`,
      verseHref: (verse) => `/reader#v${verse}`,
      footnoteLabel: "Lantern annotation",
      highlightLabel: (highlight) => `Saved ${highlight.id}`,
    });

    const number = document.querySelector("#v11 [data-verse-number]")!;
    expect(number.textContent).toBe("Range 11");
    expect(number.getAttribute("aria-label")).toBe("Read Range 11");
    expect(number.getAttribute("href")).toBe("/reader#v11");
    expect(document.querySelector("button")?.getAttribute("aria-label")).toBe("Lantern annotation");
    expect(document.querySelector("mark")?.getAttribute("aria-label")).toBe("Saved lantern");
  });

  it("renders a presentation space as one excluded space", () => {
    const { passage, content } = fixture();
    content.push({ kind: "space" }, { kind: "text", text: "Tail" });

    const document = renderDocument(
      <BibleText
        passage={passage}
        renderNote={() => <b>Host note text</b>}
        renderVerseNumber={(_, label) => <sup>Verse {label}</sup>}
      />,
    );

    expect(document.querySelector("[data-bible-space]")?.textContent).toBe(" ");
    expect(document.querySelector("[data-bible-note]")?.textContent).toBe("Host note text");
    expectVerseOffsets(document, passage);
  });
});

describe("BibleInlines", () => {
  it("renders a standalone verse with the same text, wrappers, links and icon-only note", () => {
    const { passage, content } = fixture();
    const document = renderDocument(<BibleInlines content={content} />);
    expect(selectionText(document.body)).toBe(verseText(passage, 11));
    expect(document.querySelector("[data-verse-number]")).toBeNull();
    expect(document.querySelector("em")?.textContent).toBe("bright ");
    expect(document.querySelector("[data-char='nd']")?.textContent).toBe("lanterns ");
    expect(document.querySelector(".wj")?.outerHTML).toBe('<span class="wj">glow</span>');

    expect(document.querySelector("a[data-entity-link]")?.getAttribute("href")).toBe(
      "/places/garden",
    );

    expect(document.querySelector("br")).not.toBeNull();
    expect(document.querySelector("button")?.textContent).toBe("");
    expect(document.querySelector("button svg")).not.toBeNull();
  });
});

describe("BibleFootnote", () => {
  it.each([undefined, "Lantern annotation"])(
    "renders an icon-only trigger with label %s and no verse text",
    (label) => {
      const { note } = fixture();

      const document = renderDocument(
        <span data-verse="11">
          <BibleFootnote label={label}>{note.text}</BibleFootnote>
        </span>,
      );

      const span = document.querySelector("span[data-verse]")!;
      const trigger = span.querySelector("button")!;
      expect(trigger.getAttribute("aria-label")).toBe(label ?? "Footnote");
      expect(trigger.querySelector("svg")).not.toBeNull();
      expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
      expect(trigger.textContent).toBe("");
      expect(selectionText(span)).toBe("");
      expect(span.textContent).toBe("");
      expect(span.querySelector('[role="dialog"]')).toBeNull();
    },
  );
});

describe("host renderers", () => {
  it("supports custom headings, notes, article props and merged classes", () => {
    const { document } = renderPassage({
      renderHeading: (block) => <header>{block.text}</header>,
      renderNote: (note) => <button aria-label={note.text} />,
      className: "host-class",
      title: "reader",
    });

    expect(document.querySelector("header")?.textContent).toBe("An invented sky");
    expect(document.querySelector("h2")).toBeNull();

    expect(document.querySelector("button")?.getAttribute("aria-label")).toBe(
      "Fictional lantern note.",
    );

    expect(document.querySelector("article")?.classList.contains("host-class")).toBe(true);
    expect(document.querySelector("article")?.classList.contains("space-y-4")).toBe(true);
    expect(document.querySelector("article")?.classList.contains("text-lg")).toBe(true);
    expect(document.querySelector("article")?.getAttribute("title")).toBe("reader");
  });

  it("carries red into a standalone inline tree", () => {
    const document = renderDocument(
      <BibleInlines
        red
        content={[{ kind: "em", children: [{ kind: "text", text: "Paper 🌙" }] }]}
      />,
    );

    expect(document.querySelector("em .wj")?.textContent).toBe("Paper 🌙");
    expect(selectionText(document.body)).toBe("Paper 🌙");
  });
});

describe("styling hooks", () => {
  it("exposes the Popover trigger slot", () => {
    const { document } = renderPassage();

    expect(document.querySelector("[data-footnote]")?.getAttribute("data-slot")).toBe(
      "popover-trigger",
    );
  });
});
