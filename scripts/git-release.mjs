import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { coreName, verifyReleaseTree } from "./release-tree.mjs";

export const releaseBranch = "release/bible-core";

const semver =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

const fullSha = /^[0-9a-f]{40}$/;

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

export function releaseTag(version) {
  if (typeof version !== "string" || !semver.test(version))
    throw new Error("Invalid SemVer version");

  return `bible-core-v${version}`;
}

export function validateSource(repo, sha, mainRef = "refs/remotes/origin/main") {
  if (!fullSha.test(sha)) throw new Error("Source must be a full lowercase commit SHA");
  if (git(repo, "rev-parse", "--verify", `${sha}^{commit}`) !== sha)
    throw new Error("Source must identify a commit");
  const result = spawnSync("git", ["merge-base", "--is-ancestor", sha, mainRef], { cwd: repo });
  if (result.status !== 0) throw new Error("Source commit is not an ancestor of main");
}

function remoteRef(repo, remote, ref) {
  const result = git(repo, "ls-remote", "--refs", remote, ref);

  return result ? result.split(/\s+/)[0] : "";
}

export function prepareRelease({ repo, tree, remote, source, output }) {
  if (!fullSha.test(source)) throw new Error("Source must be a full lowercase commit SHA");
  verifyReleaseTree(tree);
  const manifest = JSON.parse(readFileSync(join(tree, "package.json"), "utf8"));
  if (manifest.name !== coreName) throw new Error("Unexpected package");
  const tag = releaseTag(manifest.version);

  const sourceManifest = JSON.parse(
    readFileSync(join(repo, "packages/bible-core/package.json"), "utf8"),
  );

  if (sourceManifest.version !== manifest.version)
    throw new Error("Artifact version differs from source");
  if (remoteRef(repo, remote, `refs/tags/${tag}`)) throw new Error(`Tag already exists: ${tag}`);
  const oldBranch = remoteRef(repo, remote, `refs/heads/${releaseBranch}`);
  if (existsSync(output)) throw new Error("Candidate destination already exists");
  mkdirSync(output, { recursive: true });
  git(output, "init", "--initial-branch", "release");
  git(output, "config", "user.name", "Bible Core release");
  git(output, "config", "user.email", "release@users.noreply.github.com");

  if (oldBranch) {
    git(output, "fetch", remote, `refs/heads/${releaseBranch}`);
    if (git(output, "rev-parse", "FETCH_HEAD") !== oldBranch)
      throw new Error("Release branch changed during preparation");
    git(output, "checkout", "-B", "release", "FETCH_HEAD");
    git(output, "rm", "-r", "--ignore-unmatch", ".");
  }

  cpSync(tree, output, { recursive: true });
  git(output, "add", "--all");

  git(
    output,
    "-c",
    "commit.gpgsign=false",
    "commit",
    "--allow-empty",
    "-m",
    `release: ${tag}`,
    "-m",
    `Source-commit: ${source}`,
  );

  git(
    output,
    "-c",
    "tag.gpgsign=false",
    "tag",
    "-a",
    tag,
    "-m",
    `${tag}\n\nSource-commit: ${source}`,
  );

  return {
    tag,
    source,
    version: manifest.version,
    artifact: git(output, "rev-parse", "HEAD"),
    oldBranch,
  };
}

export function publishRelease({ repo, remote, metadata }) {
  const { tag, version, artifact, oldBranch } = metadata;
  if (tag !== releaseTag(version)) throw new Error("Tag does not match version");
  if (!fullSha.test(artifact) || (oldBranch && !fullSha.test(oldBranch)))
    throw new Error("Invalid artifact or branch SHA");
  if (git(repo, "rev-parse", `${tag}^{commit}`) !== artifact)
    throw new Error("Tag does not match artifact commit");
  const manifest = JSON.parse(git(repo, "show", `${artifact}:package.json`));
  if (manifest.name !== coreName || manifest.version !== version)
    throw new Error("Artifact manifest does not match tag");
  if (remoteRef(repo, remote, `refs/tags/${tag}`)) throw new Error(`Tag already exists: ${tag}`);

  git(
    repo,
    "push",
    "--atomic",
    `--force-with-lease=refs/heads/${releaseBranch}:${oldBranch}`,
    remote,
    `${artifact}:refs/heads/${releaseBranch}`,
    `refs/tags/${tag}:refs/tags/${tag}`,
  );
}

function main(args) {
  const [command, ...values] = args;
  if (command === "validate" && values.length === 2) return validateSource(values[0], values[1]);

  if (command === "prepare" && values.length === 5) {
    const [repo, tree, remote, source, output] = values;
    console.log(JSON.stringify(prepareRelease({ repo, tree, remote, source, output })));

    return;
  }

  if (command === "publish" && values.length === 3) {
    const [repo, remote, metadataPath] = values;

    return publishRelease({
      repo,
      remote,
      metadata: JSON.parse(readFileSync(metadataPath, "utf8")),
    });
  }

  throw new Error(
    "Usage: git-release.mjs validate <repo> <sha> | prepare <repo> <tree> <remote> <sha> <output> | publish <candidate> <remote> <metadata.json>",
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
