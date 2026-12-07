import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

const workspaceRoot = fileURLToPath(new URL("..", import.meta.url));
export const coreName = "@bible-atlas/bible-core";
export const RELEASE_DOCS = ["LICENSE", "README.md", "docs/API.md", "docs/NOTICE.md"];

function readManifest(dir) {
  return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
}

function assertNoWorkspaceDependencies(manifest) {
  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
    for (const [name, version] of Object.entries(manifest[field] ?? {})) {
      if (version.startsWith("workspace:"))
        throw new Error(`Unsupported ${field}: ${name}=${version}`);
    }
  }
}

export function releaseManifest(manifest) {
  assertNoWorkspaceDependencies(manifest);
  const { scripts: _scripts, devDependencies: _devDependencies, ...release } = manifest;

  return release;
}

export function verifyReleaseTree(dir) {
  const manifest = readManifest(dir);
  if (manifest.name !== coreName) throw new Error(`Unexpected release package: ${manifest.name}`);
  if (manifest.scripts) throw new Error("Release manifest must not contain scripts");
  if (manifest.devDependencies)
    throw new Error("Release manifest must not contain devDependencies");
  verifyEntries(dir, manifest);

  for (const doc of RELEASE_DOCS) {
    if (!readFileSync(join(dir, doc), "utf8").trim())
      throw new Error(`Empty release document: ${doc}`);
  }

  assertNoWorkspaceDependencies(manifest);
}

function verifyEntries(dir, manifest) {
  for (const [subpath, target] of Object.entries(manifest.exports)) {
    for (const file of [target.types, target.default]) {
      if (!existsSync(join(dir, file)))
        throw new Error(`Missing release entry for ${subpath}: ${file}`);
    }
  }
}

export function createReleaseTree(name, out, root = workspaceRoot) {
  // Additional packages need explicit release support before they can be shipped.
  if (name !== coreName) throw new Error(`Unknown or unsupported package: ${name}`);
  const packageDir = join(root, "packages/bible-core");
  assertNoWorkspaceDependencies(readManifest(packageDir));
  const destination = resolve(out ?? join(root, ".dev/releases/bible-core"));
  if (existsSync(destination))
    throw new Error(`Release destination already exists: ${destination}`);
  mkdirSync(dirname(destination), { recursive: true });
  const temp = mkdtempSync(join(dirname(destination), ".release-tree-"));

  try {
    const archive = packArchive(packageDir, temp);
    execFileSync("tar", ["-xzf", archive, "-C", temp]);
    const tree = join(temp, "package");

    writeFileSync(
      join(tree, "package.json"),
      `${JSON.stringify(releaseManifest(readManifest(tree)), null, 2)}\n`,
    );

    verifyReleaseTree(tree);
    renameSync(tree, destination);

    return destination;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export function packArchive(packageDir, destination) {
  execFileSync("pnpm", ["pack", "--pack-destination", destination], {
    cwd: packageDir,
    stdio: "inherit",
  });

  const archive = readdirSync(destination).find((file) => file.endsWith(".tgz"));
  if (!archive) throw new Error("Package archive was not created");

  return join(destination, archive);
}

function main(args) {
  // pnpm forwards an explicit separator to the script.
  if (args[0] === "--") args.shift();

  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { out: { type: "string" }, root: { type: "string" } },
  });

  if (positionals.length !== 1)
    throw new Error("Usage: pnpm run release:tree -- <package> [--out <dir>] [--root <dir>]");
  console.log(`Release tree: ${createReleaseTree(positionals[0], values.out, values.root)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
