import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { coreName, verifyReleaseTree } from "../../../scripts/release-tree.mjs";
import { verifyConsumer } from "./consumer-checks.mjs";

export function verifyGitRelease(url, tag, sha, version, sourceRoot) {
  if (!url || !tag || !/^[0-9a-f]{40}$/.test(sha) || !version || url.includes("#"))
    throw new Error("Expected a Git URL, tag, full commit SHA, and package version");

  const temp = mkdtempSync(join(tmpdir(), "bible-core-git-consumer-"));

  try {
    const env = {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          ([key]) => !key.startsWith("GIT_") || key === "GIT_ASKPASS",
        ),
      ),
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_COUNT: "0",
      GIT_TERMINAL_PROMPT: "0",
      XDG_CACHE_HOME: join(temp, "cache"),
      XDG_CONFIG_HOME: join(temp, "config"),
      XDG_DATA_HOME: join(temp, "data"),
      XDG_STATE_HOME: join(temp, "state"),
      npm_config_userconfig: join(temp, "npmrc"),
    };

    writeFileSync(env.npm_config_userconfig, "update-notifier=false\n");

    writeFileSync(
      join(temp, "package.json"),
      JSON.stringify({
        private: true,
        type: "module",
        dependencies: { [coreName]: `git+${url}#${tag}` },
      }),
    );

    writeFileSync(join(temp, "pnpm-workspace.yaml"), "packages: []\n");

    execFileSync(
      "pnpm",
      ["install", "--store-dir", join(temp, "store"), "--cache-dir", join(temp, "pnpm-cache")],
      { cwd: temp, env, stdio: "inherit" },
    );

    const installed = realpathSync(join(temp, "node_modules", coreName));
    const rel = relative(realpathSync(temp), installed);

    assert.ok(!isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${sep}`));
    const lock = readFileSync(join(temp, "pnpm-lock.yaml"), "utf8");

    assert.ok(
      lock.includes(sha) && lock.includes(url),
      "Git dependency resolved to an unexpected ref",
    );

    assert.ok(
      !lock.includes("link:") && !lock.includes("workspace:"),
      "Workspace dependency leaked",
    );

    assert.equal(
      JSON.parse(readFileSync(join(installed, "package.json"), "utf8")).version,
      version,
    );

    verifyReleaseTree(installed);
    verifyConsumer(temp, sourceRoot ? join(sourceRoot, "packages/bible-core") : undefined);
    console.log(`Verified ${tag} at ${sha} (${version}) in an isolated consumer.`);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [url, tag, sha, version, sourceRoot, ...extra] = process.argv.slice(2);

  if (extra.length)
    throw new Error("Usage: node verify-git-release.mjs <url> <tag> <sha> <version> [source-root]");
  verifyGitRelease(url, tag, sha, version, sourceRoot);
}
