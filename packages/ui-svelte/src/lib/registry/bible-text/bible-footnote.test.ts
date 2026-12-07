import { Window } from "happy-dom";
import { createRawSnippet } from "svelte";
import { render } from "svelte/server";
import { describe, expect, it, vi } from "vite-plus/test";
import BibleFootnote from "./bible-footnote.svelte";
import BibleInlines from "./bible-inlines.svelte";
import type { BibleNote, InlineOptions } from "./types.js";

// SSR omits portaled, closed content. Replace only that shell so the real
// BibleInlines -> BibleFootnote -> BibleInlines content path runs on the server.
vi.mock("$lib/registry/ui/popover/popover-content.svelte", async () => ({
  default: (await import("./__fixtures__/popover-content.svelte")).default,
}));

const note: BibleNote = {
  kind: "note",
  text: "A paper garden",
  content: [
    { kind: "text", text: "A paper " },
    { kind: "link", href: "/places/garden", children: [{ kind: "text", text: "garden" }] },
  ],
};

describe("footnote inline options", () => {
  it.each(["host", "standalone"])("preserves note text with links disabled via %s", async (via) => {
    const window = new Window();

    try {
      const options = { links: false };

      window.document.body.innerHTML =
        via === "host"
          ? render(BibleInlines, { props: { content: [note], ...options } }).body
          : render(BibleFootnote, { props: { note, options } }).body;

      const content = window.document.querySelector('[data-slot="popover-content"]');
      expect(content).not.toBeNull();
      expect(content!.textContent).toBe("A paper garden");
      expect(content!.querySelector("a[data-entity-link]")).toBeNull();
    } finally {
      await window.happyDOM.close();
    }
  });

  it.each([false, true])(
    "transforms note hrefs with custom link snippet=%s",
    async (customLink) => {
      const window = new Window();

      try {
        const options: InlineOptions = {
          linkHref: (href) => `/es${href}`,
          link: customLink
            ? createRawSnippet((href) => ({
                render: () => `<a data-custom-link href="${href()}">garden</a>`,
              }))
            : undefined,
        };

        window.document.body.innerHTML = render(BibleInlines, {
          props: { content: [note], ...options },
        }).body;

        const content = window.document.querySelector('[data-slot="popover-content"]');
        expect(content).not.toBeNull();
        expect(content!.textContent).toBe("A paper garden");

        const link = content!.querySelector(
          customLink ? "a[data-custom-link]" : "a[data-entity-link]",
        );

        expect(link).not.toBeNull();
        expect(link!.getAttribute("href")).toBe("/es/places/garden");
      } finally {
        await window.happyDOM.close();
      }
    },
  );
});
