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
import { fileURLToPath, pathToFileURL } from "node:url";

const workspaceRoot = fileURLToPath(new URL("..", import.meta.url));
export const coreName = "@bible-atlas/bible-core";

function readManifest(dir) {
  return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
}

export function releaseManifest(manifest) {
  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
    for (const [name, version] of Object.entries(manifest[field] ?? {})) {
      if (version.startsWith("workspace:"))
        throw new Error(`Unsupported ${field}: ${name}=${version}`);
    }
  }
  const { scripts: _scripts, devDependencies: _devDependencies, ...release } = manifest;
  return release;
}

export function verifyReleaseTree(dir) {
  const manifest = readManifest(dir);
  if (manifest.name !== coreName || manifest.scripts || manifest.devDependencies)
    throw new Error("Invalid release manifest");
  verifyEntries(dir, manifest);
  for (const doc of ["README.md", "docs/API.md", "docs/NOTICE.md"]) {
    if (!readFileSync(join(dir, doc), "utf8").trim())
      throw new Error(`Empty release document: ${doc}`);
  }
  releaseManifest(manifest);
}

function verifyEntries(dir, manifest) {
  const targets = ["index", "books", "refs", "passage", "adapters/usj", "adapters/freeUseBible"];
  if (Object.keys(manifest.exports).length !== targets.length)
    throw new Error("Update release export coverage");
  for (const target of targets) {
    for (const extension of ["js", "d.ts"]) {
      if (!existsSync(join(dir, "dist", `${target}.${extension}`)))
        throw new Error(`Missing release entry: ${target}.${extension}`);
    }
  }
}

export function createReleaseTree(name, out, root = workspaceRoot) {
  // Additional packages need explicit release support before they can be shipped.
  if (name !== coreName) throw new Error(`Unknown or unsupported package: ${name}`);
  const packageDir = join(root, "packages/bible-core");
  releaseManifest(readManifest(packageDir));
  const destination = resolve(out ?? join(root, ".dev/releases/bible-core"));
  if (existsSync(destination))
    throw new Error(`Release destination already exists: ${destination}`);
  mkdirSync(dirname(destination), { recursive: true });
  const temp = mkdtempSync(join(dirname(destination), ".release-tree-"));
  try {
    execFileSync("pnpm", ["run", "build"], { cwd: packageDir, stdio: "inherit" });
    execFileSync("pnpm", ["pack", "--pack-destination", temp], {
      cwd: packageDir,
      stdio: "inherit",
    });
    const archive = readdirSync(temp).find((file) => file.endsWith(".tgz"));
    if (!archive) throw new Error("Package archive was not created");
    execFileSync("tar", ["-xzf", join(temp, archive), "-C", temp]);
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

function main(args) {
  // pnpm forwards an explicit separator to the script.
  if (args[0] === "--") args.shift();
  const [name, flag, out, ...extra] = args;
  if (!name || (flag && (flag !== "--out" || !out)) || extra.length)
    throw new Error("Usage: pnpm run release:tree -- <package> [--out <dir>]");
  console.log(`Release tree: ${createReleaseTree(name, out)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
