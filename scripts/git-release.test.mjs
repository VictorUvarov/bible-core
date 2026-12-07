import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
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

test("hosted consumer forwards askpass credentials without embedding them in the Git URL", () => {
  const root = mkdtempSync(join(tmpdir(), "release-askpass-"));

  try {
    const askpass = join(root, "askpass");
    const pnpm = join(root, "pnpm");
    const resultFile = join(root, "result");
    const token = "dummy-private-release-token";
    writeFileSync(askpass, '#!/bin/sh\nprintf "%s" "$GH_TOKEN"\n', { mode: 0o700 });

    writeFileSync(
      pnpm,
      '#!/bin/sh\n[ "$("$GIT_ASKPASS" Password)" = "$GH_TOKEN" ] || exit 11\ncase "$(cat package.json)" in *"$GH_TOKEN"*) exit 12;; esac\nprintf ok > "$RESULT_FILE"\nexit 13\n',
      { mode: 0o700 },
    );

    const verifier = fileURLToPath(
      new URL("../packages/bible-core/scripts/verify-git-release.mjs", import.meta.url),
    );

    const result = spawnSync(
      process.execPath,
      [
        verifier,
        "https://github.com/example/private.git",
        "bible-core-v1.2.3",
        "a".repeat(40),
        "1.2.3",
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${root}:${process.env.PATH}`,
          GIT_ASKPASS: askpass,
          GH_TOKEN: token,
          RESULT_FILE: resultFile,
        },
      },
    );

    assert.notEqual(result.status, 0);
    assert.equal(readFileSync(resultFile, "utf8"), "ok");
    assert.ok(!result.stdout.includes(token) && !result.stderr.includes(token));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
