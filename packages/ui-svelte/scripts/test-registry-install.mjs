import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { coreName, packArchive } from "../../../scripts/release-tree.mjs";

const COMMAND_TIMEOUT_MS = 180_000;
const ITEMS = ["bible-text", "bible-text-skeleton"];
const uiDir = fileURLToPath(new URL("..", import.meta.url));
const workspaceRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixture = join(uiDir, "fixtures/existing-app");
const uiManifest = JSON.parse(await readFile(join(uiDir, "package.json"), "utf8"));
assert.equal(uiManifest.devDependencies["shadcn-svelte"], "1.8.2");
const cli = join(uiDir, "node_modules/shadcn-svelte/dist/index.mjs");
const temp = await mkdtemp(join(tmpdir(), "bible-registry-existing-app-"));
const consumer = join(temp, "consumer");
let server;

function run(command, args, { cwd, answerOverwritePrompts = false }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
      stdio: [answerOverwritePrompts ? "pipe" : "ignore", "pipe", "pipe"],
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
      if (!answerOverwritePrompts) return;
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

async function serveRegistryItems(names) {
  const items = new Map(
    await Promise.all(
      names.map(async (name) => [
        `/r/${name}.json`,
        await readFile(join(uiDir, `static/r/${name}.json`)),
      ]),
    ),
  );

  const registryServer = createServer((request, response) => {
    const body = items.get(request.url);
    response.writeHead(body ? 200 : 404, { "Content-Type": "application/json" });
    response.end(body ?? "{}");
  });

  await new Promise((resolve, reject) => {
    registryServer.once("error", reject);
    registryServer.listen(0, "127.0.0.1", resolve);
  });

  const url = `http://127.0.0.1:${registryServer.address().port}/r`;

  return { server: registryServer, urls: names.map((name) => `${url}/${name}.json`) };
}

async function assertInstalledImports(dir) {
  for (const [file, specifier] of [
    ["bible-text.svelte", "#lib/utils.js"],
    ["bible-footnote.svelte", "#lib/ui/popover/index.js"],
    ["bible-text-skeleton.svelte", "#lib/ui/skeleton/index.js"],
  ])
    assert.ok((await readFile(join(dir, file), "utf8")).includes(`from "${specifier}"`), file);
}

try {
  await run("pnpm", ["--filter", "@bible-atlas/ui-svelte", "run", "registry:build"], {
    cwd: workspaceRoot,
  });

  const archive = packArchive(join(workspaceRoot, "packages/bible-core"), temp);

  await cp(fixture, consumer, {
    recursive: true,
    filter: (source) => basename(source) !== "node_modules",
  });

  const consumerManifest = JSON.parse(await readFile(join(consumer, "package.json"), "utf8"));
  await run("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], { cwd: consumer });
  await run("pnpm", ["add", "--offline", "--ignore-scripts", archive], { cwd: consumer });
  const primitives = join(consumer, "src/lib/ui");
  const before = await checksums(primitives);
  // Serve only the built registry items to the CLI.
  const registry = await serveRegistryItems(ITEMS);
  server = registry.server;

  const install = await run(
    process.execPath,
    [cli, "add", "--cwd", consumer, "--yes", "--no-deps-install", ...registry.urls],
    { cwd: consumer, answerOverwritePrompts: true },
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
    if (name !== coreName) assert.equal(version, consumerManifest.devDependencies[name]);
  }

  await assertInstalledImports(join(consumer, "src/lib/components"));
  await run("pnpm", ["run", "typecheck"], { cwd: consumer });

  assert.deepEqual(
    await checksums(primitives),
    before,
    "Type checking changed customized primitives",
  );

  console.log(
    "PASS: both registry items resolve through #lib; customized primitives remain byte-identical.",
  );
} finally {
  server?.close();
  await rm(temp, { recursive: true, force: true });
}
