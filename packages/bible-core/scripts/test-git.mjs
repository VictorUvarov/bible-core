import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { prepareRelease, publishRelease } from "../../../scripts/git-release.mjs";
import { coreName, createReleaseTree } from "../../../scripts/release-tree.mjs";
import { verifyGitRelease } from "./verify-git-release.mjs";

const temp = mkdtempSync(join(tmpdir(), "bible-core-git-"));

try {
  const tree = createReleaseTree(coreName, join(temp, "release"));
  const remote = join(temp, "remote.git");
  const candidate = join(temp, "candidate");

  execFileSync("git", ["init", "--bare", remote], { stdio: "ignore" });

  const metadata = prepareRelease({
    repo: process.cwd(),
    tree,
    remote,
    source: "a".repeat(40),
    output: candidate,
  });

  verifyGitRelease(
    pathToFileURL(candidate).href,
    metadata.tag,
    metadata.artifact,
    metadata.version,
  );

  publishRelease({ repo: candidate, remote, metadata });
  verifyGitRelease(pathToFileURL(remote).href, metadata.tag, metadata.artifact, metadata.version);

  console.log(
    "Pinned Git package imports, declarations, fixture conversion and notice passed in an isolated consumer.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
