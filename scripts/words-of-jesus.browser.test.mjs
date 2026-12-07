import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { chromium } from "playwright";

async function freePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

async function startApp(packageName) {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const process = spawn(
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
    { stdio: "pipe" },
  );
  let output = "";
  process.stdout.on("data", (data) => {
    output += data;
  });
  process.stderr.on("data", (data) => {
    output += data;
  });
  after(() => process.kill());
  for (let attempt = 0; attempt < 100; attempt++) {
    if (process.exitCode !== null) throw new Error(`App exited: ${output}`);
    try {
      if ((await fetch(url)).ok) return url;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`App did not start: ${output}`);
}

test("registry styles preserve color, markup and offsets in Chromium", async () => {
  const registry = JSON.parse(await readFile(new URL("../registry.json", import.meta.url), "utf8"));
  assert.equal(
    registry.items[0].css[":where(.wj)"].color,
    "var(--bible-words-of-jesus, oklch(0.55 0.2 27))",
  );
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  after(() => browser.close());

  for (const packageName of ["@bible-atlas/ui-react", "@bible-atlas/ui-svelte"]) {
    const url = await startApp(packageName);
    const page = await browser.newPage();
    await page.goto(url);
    await page.locator("article .wj").first().waitFor();
    if (packageName === "@bible-atlas/ui-react") {
      await page.evaluate((registryColor) => {
        for (const sheet of document.styleSheets) {
          for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
            if (sheet.cssRules[i].selectorText === ":where(.wj)") sheet.deleteRule(i);
          }
        }
        const style = document.createElement("style");
        style.textContent = `:where(.wj) { color: ${registryColor}; }`;
        document.head.append(style);
      }, registry.items[0].css[":where(.wj)"].color);
    }
    const result = await page.evaluate(() => {
      const article = document.querySelector("article");
      const wj = article.querySelector(".wj");
      const initialMarkup = wj.outerHTML;
      const defaultColor = getComputedStyle(wj).color;
      const probe = document.createElement("span");
      probe.style.color = "oklch(0.55 0.2 27)";
      document.body.append(probe);
      const expectedDefault = getComputedStyle(probe).color;
      probe.remove();
      article.style.color = "rgb(12, 34, 56)";
      article.style.setProperty("--bible-words-of-jesus", "inherit");
      const inheritedColor = getComputedStyle(wj).color;
      const style = document.createElement("style");
      style.textContent = ".reader.red-letters .wj { color: rgb(180, 28, 28); }";
      document.head.append(style);
      article.classList.add("reader", "red-letters");
      const hostColor = getComputedStyle(wj).color;
      article.classList.remove("red-letters");
      const disabledColor = getComputedStyle(wj).color;
      const markup = wj.outerHTML;
      const segments = [...article.querySelectorAll('[data-verse="13"]')].map((span) => ({
        offset: Number(span.getAttribute("data-offset")),
        text: span.textContent.replace(
          span.querySelector("[data-verse-number]")?.textContent ?? "",
          "",
        ),
      }));
      return {
        defaultColor,
        expectedDefault,
        inheritedColor,
        hostColor,
        disabledColor,
        initialMarkup,
        markup,
        segments,
      };
    });
    assert.equal(result.defaultColor, result.expectedDefault, packageName);
    assert.equal(result.inheritedColor, "rgb(12, 34, 56)", packageName);
    assert.equal(result.hostColor, "rgb(180, 28, 28)", packageName);
    assert.equal(result.disabledColor, result.inheritedColor, packageName);
    assert.equal(result.markup, result.initialMarkup, packageName);
    assert.match(result.markup, /across the garden/, packageName);
    const expected = "Paper 🌙 birds ascend, silver shadows bend, and every story ends.";
    let offset = 0;
    for (const segment of result.segments) {
      assert.equal(segment.offset, offset, packageName);
      assert.equal(segment.text, expected.slice(offset, offset + segment.text.length), packageName);
      offset += segment.text.length;
    }
    assert.equal(offset, expected.length, packageName);
    await page.close();
  }
});
