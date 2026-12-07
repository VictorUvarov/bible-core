// @vitest-environment happy-dom
import { verseText } from "@bible-atlas/bible-core/passage";
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BibleText } from "./bible-text";
import { BibleTextSkeleton } from "./bible-text-skeleton";
import { fixture } from "./test-helpers";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const roots: Root[] = [];

afterEach(async () => {
  for (const root of roots.splice(0)) await act(() => root.unmount());
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

function container() {
  const element = document.createElement("div");
  document.body.append(element);

  return element;
}

describe("client rendering", () => {
  it("preserves every segment's UTF-16 offsets without SSR comment nodes", async () => {
    const { passage, highlights } = fixture();
    const host = container();
    const root = createRoot(host);
    roots.push(root);
    await act(() => root.render(<BibleText passage={passage} highlights={highlights} />));
    expect(host.innerHTML).not.toContain("<!--");

    for (const verse of [11, 13, 14, 15]) {
      const expected = verseText(passage, verse);
      let offset = 0;

      for (const span of host.querySelectorAll(`[data-verse="${verse}"]`)) {
        const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
        let text = "";
        let node = walker.nextNode();

        while (node) {
          if (
            !node.parentElement?.closest("a[data-verse-number], button[data-slot=popover-trigger]")
          )
            text += node.textContent;
          node = walker.nextNode();
        }

        expect(Number(span.getAttribute("data-offset"))).toBe(offset);
        expect(text).toBe(expected.slice(offset, offset + text.length));
        offset += text.length;
      }

      expect(offset).toBe(expected.length);
    }

    const trigger = host.querySelector("button")!;
    expect(trigger.textContent).toBe("");
    await act(() => trigger.click());
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toBe("Fictional lantern note.");
    expect(dialog?.closest("[data-verse]")).toBeNull();
    expect(host.querySelector("#v11")?.textContent).not.toContain("Fictional lantern note.");
  });

  it("hydrates the fixed skeleton without mismatch warnings", async () => {
    const skeleton = <BibleTextSkeleton label="Loading passage" srLabel="Please wait" />;
    const html = renderToString(skeleton);
    expect(renderToString(skeleton)).toBe(html);
    const host = container();
    host.innerHTML = html;
    const error = vi.spyOn(console, "error");
    const recoverable = vi.fn();

    await act(() => {
      roots.push(hydrateRoot(host, skeleton, { onRecoverableError: recoverable }));
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(host.innerHTML).toBe(html);
    const article = host.querySelector("article")!;
    expect(article.getAttribute("aria-busy")).toBe("true");
    expect(article.getAttribute("aria-live")).toBe("polite");
    expect(article.getAttribute("aria-label")).toBe("Loading passage");
    expect(host.querySelector(".sr-only")?.textContent).toBe("Please wait");

    expect(
      [...host.querySelectorAll<HTMLElement>("[data-slot=skeleton]")].map(
        (node) => node.style.width,
      ),
    ).toEqual([
      "100%",
      "97%",
      "92%",
      "64%",
      "100%",
      "95%",
      "58%",
      "98%",
      "100%",
      "91%",
      "73%",
      "100%",
      "88%",
    ]);
  });

  it("supplies the default skeleton label without extra screen-reader text", () => {
    const host = container();
    host.innerHTML = renderToString(<BibleTextSkeleton />);
    expect(host.querySelector("article")?.getAttribute("aria-label")).toBe("Loading chapter");
    expect(host.querySelector(".sr-only")).toBeNull();
  });
});
