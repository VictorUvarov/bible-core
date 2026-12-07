import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { coreName, createReleaseTree, verifyReleaseTree } from "../../../scripts/release-tree.mjs";
import { verifyConsumer } from "./consumer-checks.mjs";

const temp = mkdtempSync(join(tmpdir(), "bible-core-git-"));
try {
  const repo = createReleaseTree(coreName, join(temp, "release"));
  verifyReleaseTree(repo);
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_COUNT: "0",
    GIT_AUTHOR_NAME: "Release test",
    GIT_AUTHOR_EMAIL: "release-test@example.invalid",
    GIT_COMMITTER_NAME: "Release test",
    GIT_COMMITTER_EMAIL: "release-test@example.invalid",
    XDG_CACHE_HOME: join(temp, "cache"),
    XDG_CONFIG_HOME: join(temp, "config"),
    XDG_DATA_HOME: join(temp, "data"),
    XDG_STATE_HOME: join(temp, "state"),
    npm_config_userconfig: join(temp, "npmrc"),
  };
  writeFileSync(env.npm_config_userconfig, "update-notifier=false\n");
  const git = (...args) =>
    execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], {
      cwd: repo,
      env,
      encoding: "utf8",
    });
  git("init", "--initial-branch=release");
  git("add", "--all");
  git("commit", "-m", "test: standalone release");
  const sha = git("rev-parse", "HEAD").trim();
  const consumer = join(temp, "consumer");
  mkdirSync(consumer);
  const dependency = `git+${pathToFileURL(repo).href}#${sha}`;
  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({ private: true, type: "module", dependencies: { [coreName]: dependency } }),
  );
  writeFileSync(join(consumer, "pnpm-workspace.yaml"), "packages: []\n");
  execFileSync(
    "pnpm",
    ["install", "--store-dir", join(temp, "store"), "--cache-dir", join(temp, "cache")],
    { cwd: consumer, env, stdio: "inherit" },
  );
  const installed = realpathSync(join(consumer, "node_modules", coreName));
  const location = relative(realpathSync(consumer), installed);
  assert.ok(
    !isAbsolute(location) && location !== ".." && !location.startsWith(`..${sep}`),
    "Package escaped isolated consumer (workspace link)",
  );
  const lock = readFileSync(join(consumer, "pnpm-lock.yaml"), "utf8");
  assert.ok(
    lock.includes(sha) && lock.includes(pathToFileURL(repo).href),
    "Dependency did not resolve from pinned Git repository",
  );
  assert.ok(
    !lock.includes("link:") && !lock.includes("workspace:"),
    "Workspace dependency leaked into consumer",
  );
  verifyReleaseTree(installed);
  verifyConsumer(consumer);
  console.log(
    "Pinned Git package imports, declarations, fixture conversion and notice passed in an isolated consumer.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
