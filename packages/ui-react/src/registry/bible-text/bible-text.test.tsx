import { verseText } from "@bible-atlas/bible-core/passage";
import type { HTMLElement } from "happy-dom";
import { describe, expect, it } from "vite-plus/test";
import { BibleFootnote } from "./bible-footnote";
import { BibleInlines } from "./bible-text";
import { BibleText } from "./bible-text";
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

  it("gives only the first segment of each verse a unique ID and number link", () => {
    const { document } = renderPassage();
    const spans = [...document.querySelectorAll("span[data-verse]")];
    const seen = new Set<string>();
    expect(spans).toHaveLength(7);

    for (const span of spans) {
      const verse = span.getAttribute("data-verse")!;
      const start = !seen.has(verse);
      expect(span.hasAttribute("id")).toBe(start);
      expect(span.querySelectorAll("[data-verse-number]")).toHaveLength(start ? 1 : 0);
      if (start) expect(span.id).toBe(`v${verse}`);
      seen.add(verse);
    }

    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...seen]).toEqual(fixtureVerses.map(String));
  });

  it("lists all bridge verses and supplies the default visible and accessible labels", () => {
    const { document } = renderPassage();
    const bridge = document.querySelector("#v11")!;
    expect(bridge.getAttribute("data-verses")).toBe("11 12");
    expect(bridge.querySelector("[data-verse-number]")?.textContent).toBe("11-12");

    expect(bridge.querySelector("[data-verse-number]")?.getAttribute("aria-label")).toBe(
      "Verses 11-12",
    );

    expect(document.querySelector("#v13 [data-verse-number]")?.getAttribute("aria-label")).toBe(
      "Verse 13",
    );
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

  it.each([true, false])("preserves verseText and UTF-16 offsets with links=%s", (links) => {
    const { passage, document } = renderPassage({ links });
    expectVerseOffsets(document, passage);
  });

  it("renders every block kind and inline wrapper", () => {
    const { document } = renderPassage();
    expect(document.querySelectorAll('[data-verse="14"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-verse="13"]')).toHaveLength(2);
    expect(document.querySelector("td[colspan='2'] [data-verse='15']")).not.toBeNull();
    const decorated = document.querySelector("#v11")!;
    expect(decorated.querySelector("button[aria-label='Footnote']")).not.toBeNull();
    expect(decorated.querySelectorAll("mark").length).toBeGreaterThan(1);

    expect([...decorated.querySelectorAll(".wj")].map((node) => node.textContent).join("")).toBe(
      "glow",
    );

    expect(decorated.querySelector("em")?.textContent).toBe("bright ");
    expect(decorated.querySelector("[data-char='nd']")?.textContent).toBe("lanterns ");
    expect(decorated.querySelector("br")).not.toBeNull();
    expect(decorated.textContent).not.toContain("Fictional lantern note.");
  });

  it("places exactly one separator space outside consecutive verse spans", () => {
    const { document } = renderPassage();
    const first = document.querySelector("#v11")!;
    const Node = document.defaultView!.Node;

    const siblings = [...first.parentElement!.childNodes].filter(
      (node) => node.nodeType !== Node.COMMENT_NODE,
    );

    expect(siblings).toHaveLength(3);
    expect(siblings[0]).toBe(first);
    expect(siblings[1].nodeType).toBe(Node.TEXT_NODE);
    expect(siblings[1].textContent).toBe(" ");
    expect(siblings[2]).toBe(document.querySelector("#v13"));
  });

  it("splits a crossing highlight between two poetry spans at verse-relative offsets", () => {
    const { passage, document } = renderPassage();
    const spans = [...document.querySelectorAll('[data-verse="14"]')];
    const marks = [...document.querySelectorAll('[data-hl-id="crossing"]')];
    expect(marks).toHaveLength(2);
    expect(marks[0].closest("[data-verse]")).toBe(spans[0]);
    expect(marks[1].closest("[data-verse]")).toBe(spans[1]);
    expect(spans[2].querySelector("mark")).toBeNull();

    expect(marks.map((mark) => mark.textContent).join("")).toBe(
      verseText(passage, 14).slice(8, 18),
    );
  });

  it("keeps every overlap ID and the first highlight's accessible metadata", () => {
    const { passage, document } = renderPassage();
    const overlaps = [...document.querySelectorAll('[data-hl-ids="lantern overlap"]')];
    expect(overlaps.length).toBeGreaterThan(0);

    expect(overlaps.map((mark) => mark.textContent).join("")).toBe(
      verseText(passage, 11).slice(8, 24),
    );

    for (const mark of overlaps) {
      expect(mark.getAttribute("data-hl-id")).toBe("lantern");
      expect(mark.getAttribute("data-hl-color")).toBe("gold");
      expect(mark.getAttribute("tabindex")).toBe("0");
      expect(mark.getAttribute("aria-details")).toBe("hl-note-lantern");
      expect(mark.getAttribute("aria-label")).toBe("Highlight with note");
    }
  });

  it("renders entity links as plain text containers when links are disabled", () => {
    const enabled = renderPassage().document;
    const disabled = renderPassage({ links: false }).document;
    expect(enabled.querySelectorAll("a[data-entity-link]")).toHaveLength(1);
    expect(disabled.querySelectorAll("a[data-entity-link]")).toHaveLength(0);

    expect(selectionText(disabled.querySelector("#v11")!)).toBe(
      selectionText(enabled.querySelector("#v11")!),
    );
  });

  it("applies the host URL transform to entity links", () => {
    const { document } = renderPassage({ linkHref: (href) => `/es${href}` });
    const links = [...document.querySelectorAll("a[data-entity-link]")];
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("/es/places/garden");
    expect(links[0].textContent).toBe(" Garden");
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

  it("uses logical poetry indentation and passes language and direction to headings and paragraphs", () => {
    const { document } = renderPassage({ lang: "ar", dir: "rtl" });
    expect(document.querySelector("h2")?.textContent.trim()).toBe("An invented sky");

    for (const element of document.querySelectorAll("article, h2, p, table")) {
      expect(element.getAttribute("lang")).toBe("ar");
      expect(element.getAttribute("dir")).toBe("rtl");
    }

    const poetry = [...document.querySelectorAll<HTMLElement>("p[data-poetry]")];
    expect(poetry).toHaveLength(3);

    for (const [index, line] of poetry.entries()) {
      expect(line.style.getPropertyValue("--bible-poetry-level")).toBe(String(index + 1));
    }

    for (const element of document.querySelectorAll("*")) {
      expect(element.className).not.toMatch(/\b(?:[pm][lr]-|left-|right-|text-(?:left|right))/);

      expect(element.getAttribute("style") ?? "").not.toMatch(
        /(?:(?:padding|margin)-(?:left|right)|\b(?:left|right)\s*:)/,
      );
    }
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
  it("preserves the offset invariant with custom marks and links and keeps host annotation fields", () => {
    const { passage, highlights } = fixture();

    const enriched = new Map(
      [...highlights].map(([verse, entries]) => [
        verse,
        entries.map((entry) => ({ ...entry, owner: "reader" })),
      ]),
    );

    const document = renderDocument(
      <BibleText
        passage={passage}
        highlights={enriched}
        linkHref={(href) => `/es${href}`}
        renderMark={(annotations, children) => (
          <strong data-owner={annotations[0].owner}>{children}</strong>
        )}
        renderLink={(href, children) => (
          <a data-custom-link="" href={href}>
            {children}
          </a>
        )}
      />,
    );

    expect(document.querySelector("strong")?.getAttribute("data-owner")).toBe("reader");

    expect(document.querySelector("[data-custom-link]")?.getAttribute("href")).toBe(
      "/es/places/garden",
    );

    expect(document.querySelector("mark")).toBeNull();

    for (const verse of fixtureVerses) {
      expect(
        [...document.querySelectorAll(`[data-verse="${verse}"]`)]
          .map((segment) => selectionText(segment))
          .join(""),
      ).toBe(verseText(passage, verse));
    }
  });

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
    expect(document.querySelector("article")?.getAttribute("title")).toBe("reader");
  });

  it("renders secondary headings with inline content as h3", () => {
    const { passage } = fixture();

    passage.blocks.unshift({
      kind: "heading",
      level: 2,
      text: "Fallback",
      content: [{ kind: "em", children: [{ kind: "text", text: "Inline title" }] }],
    });

    const document = renderDocument(<BibleText passage={passage} />);
    expect(document.querySelector("h3 em")?.textContent).toBe("Inline title");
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
  it("exposes structural slots and source markers", () => {
    const { document } = renderPassage();

    const attr = (selector: string, name: string) =>
      [...document.querySelectorAll(selector)].map((element) => element.getAttribute(name));

    expect(attr("article", "data-slot")).toEqual(["bible-text"]);
    expect(attr("[data-slot=bible-heading]", "data-level")).toEqual(["1"]);
    expect(attr("[data-slot=bible-heading]", "data-marker")).toEqual(["s1"]);
    expect(attr("[data-slot=bible-paragraph]", "data-marker")).toEqual(["p", "p"]);
    expect(attr("[data-slot=bible-poetry]", "data-marker")).toEqual(["q1", "q2", "q3"]);
    expect(attr("[data-slot=bible-table]", "data-slot")).toEqual(["bible-table"]);
    expect(attr("[data-footnote]", "aria-label")).toEqual(["Footnote"]);
    expect(attr("[data-footnote]", "data-slot")).toEqual(["popover-trigger"]);
  });

  it("renders an m paragraph and a level-2 heading without changing verse text or offsets", () => {
    const { passage } = fixture();
    const paragraph = passage.blocks.find((block) => block.kind === "para");
    if (!paragraph) throw new Error("Expected fixture paragraph");
    paragraph.marker = "m";
    passage.blocks.unshift({ kind: "heading", level: 2, text: "Secondary title" });
    const { document } = renderPassage({ passage });
    const heading = document.querySelector('h3[data-slot="bible-heading"]')!;
    expect(heading.getAttribute("data-level")).toBe("2");
    expect(heading.hasAttribute("data-marker")).toBe(false);

    expect(
      document.querySelector('p[data-slot="bible-paragraph"][data-marker="m"]'),
    ).not.toBeNull();

    expectVerseOffsets(document, passage);
  });

  it("takes its direction from the passage translation unless overridden", () => {
    const passage = { ...fixture().passage, translation: { id: "x", direction: "rtl" as const } };

    expect(renderPassage({ passage }).document.querySelector("article")?.getAttribute("dir")).toBe(
      "rtl",
    );

    expect(
      renderPassage({ passage, dir: "ltr" }).document.querySelector("article")?.getAttribute("dir"),
    ).toBe("ltr");

    expect(renderPassage().document.querySelector("article")?.hasAttribute("dir")).toBe(false);
  });
});

it("Presentation space / Server-rendered markup", () => {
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
