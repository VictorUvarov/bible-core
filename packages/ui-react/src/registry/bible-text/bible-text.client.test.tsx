// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BibleText } from "./bible-text";
import { BibleTextSkeleton } from "./bible-text-skeleton";
import { expectVerseOffsets, fixture } from "./test-helpers";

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
    const { passage, highlights, verses } = fixture();
    const host = container();
    const root = createRoot(host);
    roots.push(root);
    await act(() => root.render(<BibleText passage={passage} highlights={highlights} />));
    expect(host.innerHTML).not.toContain("<!--");

    expectVerseOffsets(host, passage, verses);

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

    const skeletons = [...host.querySelectorAll<HTMLElement>("[data-slot=skeleton]")];
    expect(skeletons.length).toBeGreaterThan(0);
    expect(skeletons.every((node) => /^\d+%$/.test(node.style.width))).toBe(true);
  });

  it("supplies the default skeleton label without extra screen-reader text", () => {
    const host = container();
    host.innerHTML = renderToString(<BibleTextSkeleton />);
    expect(host.querySelector("article")?.getAttribute("aria-label")).toBe("Loading chapter");
    expect(host.querySelector(".sr-only")).toBeNull();
  });
});
