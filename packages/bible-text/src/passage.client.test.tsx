// @vitest-environment happy-dom
import { act, StrictMode } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BibleText } from "./passage.tsx";
import { expectVerseOffsets, fixture, selectionText } from "./test-helpers.tsx";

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
    expect(trigger.getAttribute("popovertarget")).toBe("v11-n1");
    expect(host.querySelector("#v11-n1")?.textContent).toBe("Fictional lantern note.");
  });

  it("retains unaffected nodes and exact text and offsets when links toggle", async () => {
    const { passage, highlights, verses } = fixture();
    const host = container();
    const root = createRoot(host);
    roots.push(root);
    await act(() => root.render(<BibleText passage={passage} highlights={highlights} links />));

    // Marks inside the replaced link subtree are intentionally recreated.
    const initial = [...host.querySelectorAll("[data-verse], mark, button[data-footnote]")].filter(
      (node) => !node.closest("a[data-entity-link]"),
    );

    const snapshot = () =>
      [...host.querySelectorAll("[data-verse]")].map((node) => ({
        verse: Number(node.getAttribute("data-verse")),
        offset: Number(node.getAttribute("data-offset")),
        text: selectionText(node),
      }));

    const before = snapshot();
    expectVerseOffsets(host, passage, verses);
    expect(host.querySelector(".bible-wj")).not.toBeNull();
    expect(initial.some((node) => node.matches("mark"))).toBe(true);
    expect(initial.some((node) => node.matches("button[data-footnote]"))).toBe(true);
    expect(host.querySelectorAll("a[data-entity-link]")).toHaveLength(1);

    for (const links of [false, true]) {
      await act(() =>
        root.render(<BibleText passage={passage} highlights={highlights} links={links} />),
      );

      expect(host.querySelectorAll("a[data-entity-link]")).toHaveLength(links ? 1 : 0);
      for (const node of initial) expect(host.contains(node)).toBe(true);
      expect(snapshot()).toEqual(before);
      expectVerseOffsets(host, passage, verses);
    }
  });
});

it("Click on a footnote", async () => {
  const { passage } = fixture();
  const onVerseClick = vi.fn();
  const host = container();
  const root = createRoot(host);
  roots.push(root);
  await act(() => root.render(<BibleText passage={passage} onVerseClick={onVerseClick} />));

  for (const selector of [
    "[data-footnote]",
    "[popover]",
    "a[data-entity-link]",
    "[data-verse-number]",
  ]) {
    await act(() => host.querySelector<HTMLElement>(selector)!.click());
  }

  expect(onVerseClick).not.toHaveBeenCalled();
  await act(() => host.querySelector<HTMLElement>("#v11 em")!.click());
  expect(onVerseClick).toHaveBeenCalledTimes(1);
  const [target, event] = onVerseClick.mock.calls[0];
  expect(target.verse).toBe(11);
  expect(target.verses).toEqual([11, 12]);
  expect(target.segment.offset).toBe(0);
  expect(event.type).toBe("click");
  await act(() => host.querySelectorAll<HTMLElement>('[data-verse="14"]')[1].click());
  expect(onVerseClick.mock.calls[1][0].segment.offset).toBe(15);
});

it("Server-rendered note IDs survive strict hydration and rerenders", async () => {
  const { passage } = fixture();

  const tree = (
    <StrictMode>
      <BibleText passage={passage} />
    </StrictMode>
  );

  const host = container();
  host.innerHTML = renderToString(tree);

  const ids = () =>
    [...host.querySelectorAll("[data-footnote]")].map((node) => node.getAttribute("popovertarget"));

  const before = ids();
  const error = vi.spyOn(console, "error");
  const recoverable = vi.fn();
  let root!: Root;

  await act(() => {
    root = hydrateRoot(host, tree, { onRecoverableError: recoverable });
    roots.push(root);
  });

  expect(ids()).toEqual(before);

  await act(() =>
    root.render(
      <StrictMode>
        <BibleText passage={passage} links={false} />
      </StrictMode>,
    ),
  );

  expect(ids()).toEqual(before);
  expect(error).not.toHaveBeenCalled();
  expect(recoverable).not.toHaveBeenCalled();
});
