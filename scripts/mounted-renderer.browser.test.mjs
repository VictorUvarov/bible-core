import assert from "node:assert/strict";
import { test } from "node:test";
import { killApps, launchBrowser, startApp } from "./browser-test-helpers.mjs";

async function snapshot(article) {
  return article.evaluate((article) =>
    [...article.querySelectorAll("[data-verse]")].map((span) => {
      const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      let text = "";

      while (walker.nextNode()) {
        if (!walker.currentNode.parentElement?.closest("[data-verse-number], [data-footnote]"))
          text += walker.currentNode.textContent;
      }

      return {
        verse: span.getAttribute("data-verse"),
        offset: Number(span.getAttribute("data-offset")),
        text,
      };
    }),
  );
}

test(
  "real registry footnotes support pointer and keyboard without changing verse text",
  { timeout: 120_000 },
  async (t) => {
    const browser = await launchBrowser();

    for (const framework of ["ui-svelte", "ui-react"]) {
      await t.test(framework, async () => {
        const url = await startApp(`@bible-atlas/${framework}`);
        const page = await browser.newPage();
        page.setDefaultTimeout(15_000);

        try {
          await page.goto(url, { waitUntil: "networkidle" });
          const article = page.locator('article[data-slot="bible-text"]').first();
          const trigger = article.getByRole("button", { name: "Footnote", exact: true });
          await trigger.waitFor();
          const before = await snapshot(article);

          assert.deepEqual(
            before.filter((span) => span.verse === "13"),
            [
              { verse: "13", offset: 0, text: "Paper 🌙 birds ascend, " },
              { verse: "13", offset: 23, text: "silver shadows bend, " },
              { verse: "13", offset: 44, text: "and every story ends." },
            ],
          );

          const dialog = page.getByRole("dialog");
          const unchanged = async () => assert.deepEqual(await snapshot(article), before);

          const opened = async () => {
            await dialog.waitFor({ state: "visible" });
            assert.equal(await trigger.getAttribute("aria-expanded"), "true");
            assert.equal(await dialog.textContent(), "A fictional note.");
            assert.equal(await dialog.evaluate((node) => node.closest("article") === null), true);
            await unchanged();
          };

          const closed = async () => {
            await dialog.waitFor({ state: "hidden" });
            assert.equal(await trigger.getAttribute("aria-expanded"), "false");

            await page.waitForFunction(() =>
              document.activeElement?.matches("button[data-footnote]"),
            );

            assert.equal(await trigger.evaluate((node) => document.activeElement === node), true);
            await unchanged();
          };

          await trigger.click();
          await opened();
          await trigger.click();
          await closed();

          for (const key of ["Enter", "Space"]) {
            await trigger.focus();
            await trigger.press(key);
            await opened();
            await page.keyboard.press("Escape");
            await closed();
          }
        } finally {
          await page.close();
          killApps();
        }
      });
    }
  },
);
