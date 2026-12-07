import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packArchive } from "../../../scripts/release-tree.mjs";
import { verifyConsumer } from "./consumer-checks.mjs";

const packageDir = fileURLToPath(new URL("..", import.meta.url));

const temp = mkdtempSync(join(tmpdir(), "bible-core-consumer-"));
const stale = join(packageDir, "dist/__stale_pack_test__.js");

try {
  mkdirSync(join(packageDir, "dist"), { recursive: true });
  writeFileSync(stale, "export const stale = true;\n");
  execFileSync("pnpm", ["build"], { cwd: packageDir, stdio: "inherit" });
  if (existsSync(stale)) throw new Error("Build retained a stale output file");
  const archive = packArchive(packageDir, temp);
  const contents = execFileSync("tar", ["-tzf", archive], { encoding: "utf8" }).split("\n");
  if (!contents.includes("package/docs/NOTICE.md")) throw new Error("Archive notice missing");
  const consumer = join(temp, "consumer");
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ private: true, type: "module" }));

  execFileSync(
    "pnpm",
    ["add", archive, "--offline", "--ignore-scripts", "--store-dir", join(temp, "store")],
    { cwd: consumer, stdio: "inherit" },
  );

  verifyConsumer(consumer);
  console.log("Packed package imports and declarations passed in an independent consumer.");
} finally {
  rmSync(stale, { force: true });
  rmSync(temp, { recursive: true, force: true });
}
