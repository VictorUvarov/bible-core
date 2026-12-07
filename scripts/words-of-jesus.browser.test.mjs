import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { killApps, launchBrowser, startApp } from "./browser-test-helpers.mjs";

const PAGE_TIMEOUT_MS = 15_000;
const TEST_TIMEOUT_MS = 120_000;
const DEFAULT_WJ_COLOR = "oklch(0.55 0.2 27)";
const HOST_TEXT_COLOR = "rgb(12, 34, 56)";
const HOST_RED = "rgb(185, 28, 28)"; // #b91c1c in the docs example
const ARTICLE_SELECTOR = 'article[data-slot="bible-text"]';

const FRAMEWORKS = [
  { dir: "ui-react", packageName: "@bible-atlas/ui-react", cssFromRegistryJson: true },
  { dir: "ui-svelte", packageName: "@bible-atlas/ui-svelte", cssFromRegistryJson: false },
];

function cssBlockAfter(markdown, marker, source) {
  const section = markdown.split(marker)[1];
  const css = section?.match(/```css\n([\s\S]*?)```/)?.[1];
  assert.ok(css, `${source}: no css block after "${marker}"`);

  return css;
}

async function readRegistryCss() {
  const registry = JSON.parse(await readFile(new URL("../registry.json", import.meta.url), "utf8"));

  return registry.items.find((item) => item.name === "bible-text").css;
}

const registryCss = await readRegistryCss();
const docs = await readFile(new URL("../docs/customization.md", import.meta.url), "utf8");

const hostCss = cssBlockAfter(
  docs,
  "### Host-controlled words-of-Jesus color",
  "docs/customization.md",
);

test("docs and READMEs show the registry's currentColor example", async () => {
  assert.equal(
    registryCss[":where(.wj)"].color,
    `var(--bible-words-of-jesus, ${DEFAULT_WJ_COLOR})`,
  );

  assert.match(hostCss, /--bible-words-of-jesus:\s*currentColor\s*;/);

  for (const framework of FRAMEWORKS) {
    const readme = await readFile(
      new URL(`../packages/${framework.dir}/README.md`, import.meta.url),
      "utf8",
    );

    assert.equal(
      cssBlockAfter(readme, "To inherit surrounding text color", `${framework.dir} README`).replace(
        /\s/g,
        "",
      ),
      hostCss.replace(/\s/g, ""),
      `${framework.dir}: README example matches customization guide`,
    );
  }
});

function cssObjectToText(css) {
  return Object.entries(css)
    .map(
      ([selector, declarations]) =>
        `${selector} { ${Object.entries(declarations)
          .map(([name, value]) => `${name}: ${value};`)
          .join(" ")} }`,
    )
    .join("\n");
}

async function replaceDemoWjRule(page, css) {
  const removed = await page.evaluate(() => {
    let removed = 0;

    for (const sheet of document.styleSheets) {
      for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
        if (sheet.cssRules[i].selectorText === ":where(.wj)") {
          sheet.deleteRule(i);
          removed++;
        }
      }
    }

    return removed;
  });

  assert.equal(removed, 1, "replace the React demo rule, not the registry rule");
  await page.addStyleTag({ content: cssObjectToText(css) });
}

async function recordColorModes(page, hostStylesheet) {
  return page.evaluate(
    ({ hostStylesheet, articleSelector, defaultColor, hostTextColor }) => {
      const article = document.querySelector(articleSelector);
      const wj = article.querySelector(".wj");
      article.style.color = hostTextColor;

      const snapshot = () => ({
        markup: [...article.querySelectorAll(".wj")].map((node) => node.outerHTML),
        segments: [...article.querySelectorAll("[data-verse]")].map((span) => {
          const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
          const textNodes = [];
          // Mirrors selectionText in packages/ui-react/src/registry/bible-text/test-helpers.tsx.
          const excluded = "a[data-verse-number], button[data-slot=popover-trigger]";

          while (walker.nextNode()) {
            if (!walker.currentNode.parentElement?.closest(excluded))
              textNodes.push(walker.currentNode.textContent);
          }

          return {
            verse: span.getAttribute("data-verse"),
            offset: Number(span.getAttribute("data-offset")),
            text: textNodes.join(""),
          };
        }),
      });

      const probe = document.createElement("span");
      probe.style.color = defaultColor;
      document.body.append(probe);
      const expectedDefault = getComputedStyle(probe).color;
      probe.remove();
      const modes = [];

      const record = (mode) =>
        modes.push({ mode, color: getComputedStyle(wj).color, ...snapshot() });

      record("default");
      // Pitfall: inherit takes the parent's unset variable, so var() uses red.
      article.style.setProperty("--bible-words-of-jesus", "inherit");
      record("pitfall: bare inherit uses the default red");
      article.style.removeProperty("--bible-words-of-jesus");
      const style = document.createElement("style");
      style.textContent = hostStylesheet;
      document.head.append(style);
      article.classList.add("reader");
      record("inherited");
      article.classList.add("red-letters");
      record("host-enabled");
      article.classList.remove("red-letters");
      record("host-disabled");

      return { expectedDefault, modes };
    },
    {
      hostStylesheet,
      articleSelector: ARTICLE_SELECTOR,
      defaultColor: DEFAULT_WJ_COLOR,
      hostTextColor: HOST_TEXT_COLOR,
    },
  );
}

function stripSvelteScopeClasses(markup) {
  return markup.map((html) =>
    html.replace(/class="([^"]*)"/g, (_, classes) => {
      const normalized = classes
        .split(/\s+/)
        .filter((name) => !/^svelte-[a-z0-9]+$/.test(name))
        .join(" ");

      return `class="${normalized}"`;
    }),
  );
}

test(
  "registry styles preserve color, markup and offsets in Chromium",
  { timeout: TEST_TIMEOUT_MS },
  async (t) => {
    const browser = await launchBrowser();

    for (const framework of FRAMEWORKS) {
      await t.test(framework.packageName, async () => {
        const url = await startApp(framework.packageName);
        const page = await browser.newPage();
        page.setDefaultTimeout(PAGE_TIMEOUT_MS);

        try {
          await page.goto(url);
          await page.locator(`${ARTICLE_SELECTOR} .wj`).first().waitFor();

          // Svelte delivers its global .wj rule in the copied BibleInlines component.
          // Keep that compiled stylesheet intact; never inject a substitute rule.
          if (framework.cssFromRegistryJson) {
            // React delivers CSS as shadcn registry JSON, not component styles.
            // Replace the demo copy with every rule from that delivery object.
            await replaceDemoWjRule(page, registryCss);
          }

          const result = await recordColorModes(page, hostCss);

          const expectedColors = {
            default: result.expectedDefault,
            "pitfall: bare inherit uses the default red": result.expectedDefault,
            inherited: HOST_TEXT_COLOR,
            "host-enabled": HOST_RED,
            "host-disabled": HOST_TEXT_COLOR,
          };

          assert.deepEqual(
            result.modes.map((mode) => mode.mode),
            Object.keys(expectedColors),
          );

          const initial = result.modes[0];
          const normalizedMarkup = stripSvelteScopeClasses(initial.markup);

          assert.deepEqual(normalizedMarkup, ['<span class="wj">across the garden</span>']);

          const expectedPoetry = [
            "Paper 🌙 birds ascend, ",
            "silver shadows bend, ",
            "and every story ends.",
          ];

          const poetry = initial.segments.filter((segment) => segment.verse === "13");

          assert.deepEqual(
            poetry.map((segment) => segment.text),
            expectedPoetry,
          );

          const expectedOffsets = expectedPoetry.map(
            (_, i) => expectedPoetry.slice(0, i).join("").length,
          );

          assert.deepEqual(
            poetry.map((segment) => segment.offset),
            expectedOffsets,
          );

          assert.notEqual(
            expectedPoetry[0].length,
            [...expectedPoetry[0]].length,
            "surrogate pair distinguishes UTF-16 from code points",
          );

          for (const mode of result.modes) {
            assert.equal(mode.color, expectedColors[mode.mode], mode.mode);
            assert.deepEqual(mode.markup, initial.markup, `${mode.mode}: all .wj markup`);

            assert.deepEqual(
              mode.segments,
              initial.segments,
              `${mode.mode}: exact text and UTF-16 offsets`,
            );
          }
        } finally {
          try {
            await page.close();
          } finally {
            killApps();
          }
        }
      });
    }
  },
);
