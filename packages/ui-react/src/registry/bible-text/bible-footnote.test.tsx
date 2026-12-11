import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";
import { BibleFootnote } from "./bible-footnote";
import { BibleInlines } from "./bible-text";
import { BibleText } from "./bible-text";
import { fixture, renderDocument } from "./test-helpers";
import type { BibleNote } from "@/components/types";
import type { BibleFootnoteProps } from "./bible-footnote";

// Closed portals omit their content during SSR. Replace only the content shell
// to exercise the real recursive renderer and inspect transformed note links.
vi.mock("@/components/ui/popover", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/ui/popover")>()),
  PopoverContent: ({ children }: { children: React.ReactNode }) => (
    <aside data-note-content="">{children}</aside>
  ),
}));

vi.mock("./bible-footnote", async (importOriginal) => {
  const original = await importOriginal<typeof import("./bible-footnote")>();

  return {
    BibleFootnote: vi.fn((props: BibleFootnoteProps) => <original.BibleFootnote {...props} />),
  };
});

const note: BibleNote = {
  kind: "note",
  text: "A paper garden",
  content: [
    { kind: "text", text: "A paper " },
    { kind: "link", href: "/places/garden", children: [{ kind: "text", text: "garden" }] },
  ],
};

describe("footnote inline options and client boundary", () => {
  it("keeps note text with links disabled", () => {
    const document = renderDocument(<BibleInlines content={[note]} links={false} />);
    expect(document.querySelector("aside")?.textContent).toBe("A paper garden");
    expect(document.querySelector("aside a")).toBeNull();
  });

  it.each([false, true])("transforms note hrefs with custom link renderer=%s", (customLink) => {
    const document = renderDocument(
      <BibleInlines
        content={[note]}
        linkHref={(href) => `/es${href}`}
        renderLink={
          customLink
            ? (href, children) => (
                <a data-custom-link="" href={href}>
                  {children}
                </a>
              )
            : undefined
        }
      />,
    );

    expect(document.querySelector("aside")?.textContent).toBe("A paper garden");
    expect(document.querySelector("aside a")?.getAttribute("href")).toBe("/es/places/garden");

    expect(
      document
        .querySelector("aside a")
        ?.hasAttribute(customLink ? "data-custom-link" : "data-entity-link"),
    ).toBe(true);
  });

  it("passes only label and fully rendered children across the client boundary", () => {
    vi.mocked(BibleFootnote).mockClear();
    const { passage, highlights } = fixture();

    const document = renderDocument(
      <BibleText
        passage={passage}
        highlights={highlights}
        linkHref={(href) => `/es${href}`}
        highlightLabel={(highlight) => `Saved ${highlight.id}`}
        verseLabel={(segment) => `Verse ${segment.verse}`}
        footnoteLabel="Annotation"
        renderLink={(href, children) => <a href={href}>{children}</a>}
      />,
    );

    expect(document.querySelector("button[aria-label='Annotation']")).not.toBeNull();
    expect(vi.mocked(BibleFootnote).mock.calls).toHaveLength(1);
    const props = vi.mocked(BibleFootnote).mock.calls[0][0];
    expect(Object.keys(props).sort()).toEqual(["children", "label"]);
    expect(props.label).toBe("Annotation");

    // Pre-rendered children contain host output rather than a BibleInlines
    // element carrying linkHref/renderLink functions into the client module.
    function assertRendered(value: React.ReactNode): void {
      if (Array.isArray(value)) {
        value.forEach(assertRendered);
      } else if (value && typeof value === "object" && "props" in value) {
        const element = value as React.ReactElement<Record<string, unknown>>;
        expect(typeof element.type).not.toBe("function");
        for (const prop of Object.values(element.props)) expect(typeof prop).not.toBe("function");
        assertRendered(element.props.children as React.ReactNode);
      }
    }

    assertRendered(props.children);
    expect(renderToString(props.children)).toContain("Fictional lantern note.");
  });

  it("uses fallback note text and does not forward custom note renderers recursively", () => {
    const renderNote = vi.fn((value: BibleNote) => <span>{value.text}</span>);
    const document = renderDocument(<BibleInlines content={[note]} renderNote={renderNote} />);
    expect(renderNote).toHaveBeenCalledWith(note);
    expect(document.querySelector("button")).toBeNull();

    expect(
      renderDocument(
        <BibleInlines content={[{ kind: "note", text: "Plain note" }]} />,
      ).querySelector("aside")?.textContent,
    ).toBe("Plain note");
  });
});
