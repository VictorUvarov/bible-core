import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

async function rewrite(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      await rewrite(path);
    } else if (entry.name.endsWith(".d.ts")) {
      const source = await readFile(path, "utf8");

      const output = source.replace(
        /((?:from\s+|import\s*\()["'])(\.{1,2}\/[^"']+)\.ts(["'])/g,
        "$1$2.js$3",
      );

      if (source !== output) await writeFile(path, output);
    }
  }
}

await rewrite(dist);
