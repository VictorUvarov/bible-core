import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

const ui = fileURLToPath(new URL("..", import.meta.url));
const root = fileURLToPath(new URL("../../..", import.meta.url));
const fixture = join(ui, "fixtures/existing-app");
const manifest = JSON.parse(await readFile(join(ui, "package.json"), "utf8"));
const COMMAND_TIMEOUT_MS = 180_000;
assert.equal(manifest.devDependencies["shadcn-svelte"], "1.8.2");
const cli = join(ui, "node_modules/shadcn-svelte/dist/index.mjs");
const temp = await mkdtemp(join(tmpdir(), "bible-registry-existing-app-"));
const consumer = join(temp, "consumer");
let server;

// Reply only when an overwrite prompt appears. --yes does not answer these prompts.
// A missing prompt, timeout, closed stdin or failed process must fail the check.
function run(command, args, cwd, declineOverwrites = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
      stdio: [declineOverwrites ? "pipe" : "ignore", "pipe", "pipe"],
    });

    let output = "";
    const answeredPrompts = new Set();
    let failure;

    const timer = setTimeout(() => {
      failure = new Error(`Timed out: ${command} ${args.join(" ")}`);
      child.kill("SIGKILL");
    }, COMMAND_TIMEOUT_MS);

    child.stdin?.on("error", (error) => {
      failure = error;
    });

    const onData = (data) => {
      process.stdout.write(data);
      output += data.toString();
      if (!declineOverwrites) return;
      const prompts = stripVTControlCharacters(output).match(/Would you like to[^\r\n]*\?/g) ?? [];

      for (const prompt of prompts) {
        if (answeredPrompts.has(prompt)) continue;

        if (!prompt.includes("overwrite")) {
          failure = new Error(`Unexpected confirmation: ${prompt}`);
          child.kill("SIGKILL");

          return;
        }

        child.stdin.write("n\n");
        answeredPrompts.add(prompt);
      }
    };

    child.stdout.on("data", onData);
    child.stderr.on("data", onData);

    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.once("close", (code) => {
      clearTimeout(timer);
      if (failure) reject(failure);
      else if (code !== 0)
        reject(new Error(`Command failed (${code}): ${command} ${args.join(" ")}`));
      else resolve({ output: stripVTControlCharacters(output), answered: answeredPrompts.size });
    });
  });
}

async function checksums(dir, prefix = "") {
  const result = {};

  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const relative = join(prefix, entry.name);
    if (entry.isDirectory())
      Object.assign(result, await checksums(join(dir, entry.name), relative));
    else
      result[relative] = createHash("sha256")
        .update(await readFile(join(dir, entry.name)))
        .digest("hex");
  }

  return result;
}

let bodyError;
let cleanupError;

try {
  await run("pnpm", ["--filter", "@bible-atlas/ui-svelte", "run", "registry:build"], root);

  // Pack Core independently; the consumer must not resolve a workspace source link.
  await run(
    "pnpm",
    ["--filter", "@bible-atlas/bible-core", "pack", "--pack-destination", temp],
    root,
  );

  const archive = (await readdir(temp)).find((name) => name.endsWith(".tgz"));
  assert.ok(archive, "Core archive was not produced");

  await cp(fixture, consumer, {
    recursive: true,
    filter: (source) => basename(source) !== "node_modules",
  });

  const consumerManifest = JSON.parse(await readFile(join(consumer, "package.json"), "utf8"));
  await run("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], consumer);
  await run("pnpm", ["add", "--offline", "--ignore-scripts", join(temp, archive)], consumer);
  const primitives = join(consumer, "src/lib/ui");
  const before = await checksums(primitives);

  // An ephemeral registry transport, never a dev/preview app server. Always closed below.
  const items = new Map(
    await Promise.all(
      ["bible-text", "bible-text-skeleton"].map(async (name) => [
        `/r/${name}.json`,
        await readFile(join(ui, `static/r/${name}.json`)),
      ]),
    ),
  );

  server = createServer((request, response) => {
    const body = items.get(request.url);
    response.writeHead(body ? 200 : 404, { "Content-Type": "application/json" });
    response.end(body ?? "{}");
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const url = `http://127.0.0.1:${server.address().port}/r`;

  const install = await run(
    process.execPath,
    [
      cli,
      "add",
      "--cwd",
      consumer,
      "--yes",
      "--no-deps-install",
      `${url}/bible-text.json`,
      `${url}/bible-text-skeleton.json`,
    ],
    consumer,
    true,
  );

  assert.equal(
    install.answered,
    3,
    "Expected global, Popover and Skeleton overwrite prompts; preservation cannot pass silently",
  );

  assert.match(install.output, /No, let me decide individually/);
  assert.match(install.output, /existing popover/);
  assert.match(install.output, /existing skeleton/);
  assert.deepEqual(await checksums(primitives), before, "Customized primitive files changed");
  console.log(`Preserved ${Object.keys(before).length} customized primitive files (SHA-256).`);
  // The CLI may declare new dependencies. Fail if they were not preinstalled at exact versions.
  const installedManifest = JSON.parse(await readFile(join(consumer, "package.json"), "utf8"));

  for (const [name, version] of Object.entries(installedManifest.dependencies ?? {})) {
    if (name !== "@bible-atlas/bible-core")
      assert.equal(version, consumerManifest.devDependencies[name]);
  }

  const components = join(consumer, "src/lib/components");

  assert.match(
    await readFile(join(components, "bible-text.svelte"), "utf8"),
    /from "#lib\/utils\.js"/,
  );

  assert.match(
    await readFile(join(components, "bible-footnote.svelte"), "utf8"),
    /from "#lib\/ui\/popover\/index\.js"/,
  );

  assert.match(
    await readFile(join(components, "bible-text-skeleton.svelte"), "utf8"),
    /from "#lib\/ui\/skeleton\/index\.js"/,
  );

  await run("pnpm", ["run", "typecheck"], consumer);

  assert.deepEqual(
    await checksums(primitives),
    before,
    "Type checking changed customized primitives",
  );

  console.log(
    "PASS: both registry items resolve through #lib; customized primitives remain byte-identical.",
  );
} catch (error) {
  bodyError = error;
} finally {
  try {
    if (server)
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
  } catch (error) {
    cleanupError = error;
  } finally {
    try {
      await rm(temp, { recursive: true, force: true });
    } catch (error) {
      cleanupError ??= error;
    }
  }
}

if (bodyError) throw bodyError;
if (cleanupError) throw cleanupError;
