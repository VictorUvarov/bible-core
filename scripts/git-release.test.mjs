import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { prepareRelease, publishRelease, releaseTag, validateSource } from "./git-release.mjs";
import { RELEASE_DOCS } from "./release-tree.mjs";

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "git-release-"));
  const remote = join(root, "remote.git");
  const repo = join(root, "source");
  const tree = join(root, "tree");
  mkdirSync(repo);
  mkdirSync(tree);
  git(root, "init", "--bare", remote);
  git(repo, "init", "--initial-branch", "main");
  git(repo, "config", "user.name", "Test");
  git(repo, "config", "user.email", "test@example.invalid");
  mkdirSync(join(repo, "packages/bible-core"), { recursive: true });

  const manifest = JSON.stringify({
    name: "@bible-atlas/bible-core",
    version: "1.2.3",
    exports: {},
  });

  writeFileSync(join(repo, "packages/bible-core/package.json"), manifest);
  writeFileSync(join(tree, "package.json"), manifest);

  for (const doc of RELEASE_DOCS) {
    mkdirSync(join(tree, doc, ".."), { recursive: true });
    writeFileSync(join(tree, doc), "content");
  }

  git(repo, "add", ".");
  git(repo, "commit", "-m", "source");
  const source = git(repo, "rev-parse", "HEAD");

  return { root, remote, repo, tree, source };
}

test("accepts SemVer versions and rejects malformed versions", () => {
  for (const version of ["0.1.0", "1.2.3-alpha.1", "1.2.3+build.04"])
    assert.equal(releaseTag(version), `bible-core-v${version}`);
  for (const version of ["v1.0.0", "01.0.0", "1.0", "1.0.0-01", "1.0.0+"])
    assert.throws(() => releaseTag(version), /Invalid SemVer/);
});

test("validates full source commits and main ancestry", () => {
  const f = fixture();

  try {
    validateSource(f.repo, f.source, "refs/heads/main");

    assert.throws(
      () => validateSource(f.repo, f.source.slice(0, 7), "refs/heads/main"),
      /full lowercase/,
    );

    git(f.repo, "checkout", "--orphan", "other");
    git(f.repo, "commit", "--allow-empty", "-m", "other");

    assert.throws(
      () => validateSource(f.repo, git(f.repo, "rev-parse", "HEAD"), "refs/heads/main"),
      /not an ancestor/,
    );
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("publishes tagged artifact atomically and rejects collision and mismatched versions", () => {
  const f = fixture();

  try {
    const candidate = join(f.root, "candidate");
    const meta = prepareRelease({ ...f, output: candidate });
    assert.match(git(candidate, "show", "-s", "--format=%B", "HEAD"), new RegExp(f.source));
    assert.equal(git(candidate, "cat-file", "-t", meta.tag), "tag");

    assert.throws(
      () =>
        publishRelease({
          repo: candidate,
          remote: f.remote,
          metadata: { ...meta, version: "9.0.0" },
        }),
      /Tag does not match/,
    );

    publishRelease({ repo: candidate, remote: f.remote, metadata: meta });

    assert.equal(
      git(f.root, "ls-remote", f.remote, "refs/heads/release/bible-core").split(/\s+/)[0],
      meta.artifact,
    );

    assert.throws(
      () => publishRelease({ repo: candidate, remote: f.remote, metadata: meta }),
      /Tag already exists/,
    );

    assert.throws(
      () => prepareRelease({ ...f, output: join(f.root, "other") }),
      /Tag already exists/,
    );
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("branch races and rejected tags leave both refs unchanged", () => {
  const f = fixture();

  try {
    const candidate = join(f.root, "candidate");
    const meta = prepareRelease({ ...f, output: candidate });
    git(f.repo, "push", f.remote, `HEAD:refs/heads/release/bible-core`);
    assert.throws(() => publishRelease({ repo: candidate, remote: f.remote, metadata: meta }));
    assert.equal(git(f.root, "ls-remote", "--refs", f.remote, `refs/tags/${meta.tag}`), "");

    assert.equal(
      git(f.root, "ls-remote", "--refs", f.remote, "refs/heads/release/bible-core").split(/\s+/)[0],
      f.source,
    );
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("rejects artifact version mismatch", () => {
  const f = fixture();

  try {
    const manifest = JSON.parse(readFileSync(join(f.tree, "package.json"), "utf8"));
    manifest.version = "2.0.0";
    writeFileSync(join(f.tree, "package.json"), JSON.stringify(manifest));

    assert.throws(
      () => prepareRelease({ ...f, output: join(f.root, "candidate") }),
      /Artifact version differs/,
    );
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("a rejected atomic push publishes neither branch nor tag", () => {
  const f = fixture();

  try {
    const candidate = join(f.root, "candidate");
    const meta = prepareRelease({ ...f, output: candidate });
    const hook = join(f.remote, "hooks/pre-receive");

    writeFileSync(hook, "#!/bin/sh\nexit 1\n");
    chmodSync(hook, 0o755);
    assert.throws(() => publishRelease({ repo: candidate, remote: f.remote, metadata: meta }));
    assert.equal(git(f.root, "ls-remote", "--refs", f.remote, `refs/tags/${meta.tag}`), "");
    assert.equal(git(f.root, "ls-remote", "--refs", f.remote, "refs/heads/release/bible-core"), "");
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});
