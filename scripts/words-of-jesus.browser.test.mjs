import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { chromium } from "playwright";

const SERVER_READY_ATTEMPTS = 100;
const SERVER_READY_DELAY_MS = 100;
const PAGE_TIMEOUT_MS = 15_000;
const TEST_TIMEOUT_MS = 120_000;

const children = new Set();
let browser;

function killApps() {
  for (const child of children) {
    if (!child.pid) continue;

    try {
      // pnpm and Vite both spawn descendants. Kill their entire process group,
      // even if the pnpm parent has already exited.
      process.kill(-child.pid, "SIGKILL");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  }

  children.clear();
}

after(async () => {
  killApps();
  await browser?.close();
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    killApps();
    void browser?.close().finally(() => process.exit(1));
    if (!browser) process.exit(1);
  });
}

async function freePort() {
  const server = createServer();

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const { port } = server.address();

  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );

  return port;
}

async function startApp(packageName) {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;

  const child = spawn(
    "pnpm",
    [
      "--filter",
      packageName,
      "run",
      "dev",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { stdio: "pipe", detached: true },
  );

  children.add(child);
  let spawnError;

  child.on("error", (error) => {
    spawnError = error;
  });

  let output = "";

  child.stdout.on("data", (data) => {
    output += data;
  });

  child.stderr.on("data", (data) => {
    output += data;
  });

  for (let attempt = 0; attempt < SERVER_READY_ATTEMPTS; attempt++) {
    if (spawnError) throw spawnError;
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error(`App exited: ${output}`);

    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return url;
    } catch {}

    await new Promise((resolve) => setTimeout(resolve, SERVER_READY_DELAY_MS));
  }

  throw new Error(`App did not start: ${output}`);
}

test(
  "registry styles preserve color, markup and offsets in Chromium",
  { timeout: TEST_TIMEOUT_MS },
  async (t) => {
    const registry = JSON.parse(
      await readFile(new URL("../registry.json", import.meta.url), "utf8"),
    );

    const registryCss = registry.items.find((item) => item.name === "bible-text").css;

    assert.equal(
      registryCss[":where(.wj)"].color,
      "var(--bible-words-of-jesus, oklch(0.55 0.2 27))",
    );

    const docs = await readFile(new URL("../docs/customization.md", import.meta.url), "utf8");

    const hostCss = docs
      .split("### Host-controlled words-of-Jesus color")[1]
      .match(/```css\n([\s\S]*?)```/)[1];

    assert.match(hostCss, /--bible-words-of-jesus:\s*currentColor\s*;/);

    for (const framework of ["ui-react", "ui-svelte"]) {
      const readme = await readFile(
        new URL(`../packages/${framework}/README.md`, import.meta.url),
        "utf8",
      );

      assert.equal(
        readme
          .split("To inherit surrounding text color")[1]
          .match(/```css\n([\s\S]*?)```/)[1]
          .replace(/\s/g, ""),
        hostCss.replace(/\s/g, ""),
        `${framework}: README example matches customization guide`,
      );
    }

    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    });

    try {
      for (const packageName of ["@bible-atlas/ui-react", "@bible-atlas/ui-svelte"]) {
        await t.test(packageName, async () => {
          const url = await startApp(packageName);
          const page = await browser.newPage();
          page.setDefaultTimeout(PAGE_TIMEOUT_MS);

          try {
            await page.goto(url);
            await page.locator('article[data-slot="bible-text"] .wj').first().waitFor();

            if (packageName === "@bible-atlas/ui-react") {
              // React delivers CSS as shadcn registry JSON, not component styles.
              // Replace the demo copy with every rule from that delivery object.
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

              await page.addStyleTag({
                content: Object.entries(registryCss)
                  .map(
                    ([selector, declarations]) =>
                      `${selector} { ${Object.entries(declarations)
                        .map(([name, value]) => `${name}: ${value};`)
                        .join(" ")} }`,
                  )
                  .join("\n"),
              });
            }

            // Svelte delivers its global .wj rule in the copied BibleInlines component.
            // Keep that compiled stylesheet intact; never inject a substitute rule.
            const result = await page.evaluate((hostCss) => {
              const article = document.querySelector('article[data-slot="bible-text"]');
              const wj = article.querySelector(".wj");
              article.style.color = "rgb(12, 34, 56)";

              const snapshot = () => ({
                markup: [...article.querySelectorAll(".wj")].map((node) => node.outerHTML),
                segments: [...article.querySelectorAll("[data-verse]")].map((span) => {
                  const clone = span.cloneNode(true);

                  clone
                    .querySelectorAll("[data-verse-number], [data-footnote]")
                    .forEach((node) => node.remove());

                  return {
                    verse: span.getAttribute("data-verse"),
                    offset: Number(span.getAttribute("data-offset")),
                    text: clone.textContent,
                  };
                }),
              });

              const probe = document.createElement("span");
              probe.style.color = "oklch(0.55 0.2 27)";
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
              style.textContent = hostCss;
              document.head.append(style);
              article.classList.add("reader");
              record("inherited");
              article.classList.add("red-letters");
              record("host-enabled");
              article.classList.remove("red-letters");
              record("host-disabled");

              return { expectedDefault, modes };
            }, hostCss);

            const expectedColors = [
              result.expectedDefault,
              result.expectedDefault,
              "rgb(12, 34, 56)",
              "rgb(185, 28, 28)",
              "rgb(12, 34, 56)",
            ];

            const initial = result.modes[0];

            const normalizedMarkup = initial.markup.map((markup) =>
              markup.replace(/class="([^"]*)"/g, (_, classes) => {
                const normalized = classes
                  .split(/\s+/)
                  .filter((name) => !/^svelte-[a-z0-9]+$/.test(name))
                  .join(" ");

                return `class="${normalized}"`;
              }),
            );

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

            assert.deepEqual(
              poetry.map((segment) => segment.offset),
              // First: 5 + 1 + 2 + 1 + 5 + 1 + 7 + 1 = 23 UTF-16 units (22 code points); next: 23 + 21 = 44.
              [0, 23, 44],
            );

            assert.equal(
              poetry.map((segment) => segment.text).join(""),
              "Paper 🌙 birds ascend, silver shadows bend, and every story ends.",
            );

            assert.notEqual(
              expectedPoetry[0].length,
              [...expectedPoetry[0]].length,
              "surrogate pair distinguishes UTF-16 from code points",
            );

            for (const [index, mode] of result.modes.entries()) {
              assert.equal(mode.color, expectedColors[index], mode.mode);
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
    } finally {
      killApps();
      await browser.close();
    }
  },
);
