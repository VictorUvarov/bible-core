import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after } from "node:test";
import { chromium } from "playwright";

export const PAGE_TIMEOUT_MS = 15_000;
export const TEST_TIMEOUT_MS = 120_000;
export const MOUNTED_SELECTION_EXCLUDED = "[data-verse-number], [data-footnote]";
// Mirrors selectionText in packages/ui-react/src/registry/bible-text/test-helpers.tsx.
export const WJ_SELECTION_EXCLUDED = "a[data-verse-number], button[data-slot=popover-trigger]";

// Runs in the page, using only DOM globals and the explicit exclusion selector.
export function verseSegments(root, excluded) {
  return [...root.querySelectorAll("[data-verse]")].map((span) => {
    const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
    let text = "";

    while (walker.nextNode()) {
      if (!walker.currentNode.parentElement?.closest(excluded))
        text += walker.currentNode.textContent;
    }

    return {
      verse: span.getAttribute("data-verse"),
      offset: Number(span.getAttribute("data-offset")),
      text,
    };
  });
}

const SERVER_READY_ATTEMPTS = 100;
const SERVER_READY_DELAY_MS = 100;
const SERVER_PROBE_TIMEOUT_MS = 1000;
const children = new Set();
let browser;

export async function launchBrowser() {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });

  return browser;
}

export function killApps() {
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
    if (browser) browser.close().finally(() => process.exit(1));
    else process.exit(1);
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

export async function startApp(packageName) {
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
      if ((await fetch(url, { signal: AbortSignal.timeout(SERVER_PROBE_TIMEOUT_MS) })).ok)
        return url;
    } catch {
      /* not listening yet; retry */
    }

    await new Promise((resolve) => setTimeout(resolve, SERVER_READY_DELAY_MS));
  }

  throw new Error(`App did not start: ${output}`);
}
