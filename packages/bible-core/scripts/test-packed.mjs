import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = fileURLToPath(new URL("..", import.meta.url));

const temp = mkdtempSync(join(tmpdir(), "bible-core-consumer-"));
const stale = join(packageDir, "dist/__stale_pack_test__.js");

try {
  mkdirSync(join(packageDir, "dist"), { recursive: true });
  writeFileSync(stale, "export const stale = true;\n");
  execFileSync("pnpm", ["build"], { cwd: packageDir, stdio: "inherit" });
  if (existsSync(stale)) throw new Error("Build retained a stale output file");
  execFileSync("pnpm", ["pack", "--pack-destination", temp], { cwd: packageDir, stdio: "inherit" });
  const archive = readdirSync(temp).find((name) => name.endsWith(".tgz"));
  if (!archive) throw new Error("Package archive was not created");
  const consumer = join(temp, "consumer");
  mkdirSync(consumer);
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ private: true, type: "module" }));
  copyFileSync(
    join(packageDir, "src/adapters/__fixtures__/free-use-bible.json"),
    join(consumer, "chapter.json"),
  );
  execFileSync(
    "pnpm",
    [
      "add",
      join(temp, archive),
      "--offline",
      "--ignore-scripts",
      "--store-dir",
      join(temp, "store"),
    ],
    { cwd: consumer, stdio: "inherit" },
  );

  const entries = ["", "/books", "/refs", "/passage", "/adapters/usj", "/adapters/free-use-bible"];
  const imports = entries
    .map((entry, i) => `import * as entry${i} from "@bible-atlas/bible-core${entry}";`)
    .join("\n");
  const assertion = `
    if (entry0.resolveBook !== entry1.resolveBook || entry0.fromFreeUseBible !== entry5.fromFreeUseBible) throw new Error("Root exports differ");
    if (entry1.resolveBook("JHN")?.osis !== "John") throw new Error("Book lookup failed");
    if (entry2.formatUsfmRef(entry2.parseUsfmRef("JHN.3.16")) !== "JHN.3.16") throw new Error("Reference failed");
    if (entry3.inlineText([{kind:"text", text:"test"}]) !== "test") throw new Error("Passage failed");
    if (typeof entry4.fromUsj !== "function") throw new Error("USJ adapter missing");
    const input = JSON.parse(readFileSync("chapter.json", "utf8"));
    const passage = entry5.fromFreeUseBible(input);
    if (passage.book !== "PSA" || passage.chapter !== 1) throw new Error("Passage reference differs");
    if (!passage.blocks.some(block => block.kind === "heading" && block.text === "A heading")) throw new Error("Heading missing");
    const verses = passage.blocks.flatMap(block => block.kind === "para" || block.kind === "poetry" ? block.verses : []);
    const first = verses.filter(verse => verse.verse === 1);
    if (first.map(verse => entry3.inlineText(verse.content)).join("") !== "First spokencontinued") throw new Error("Verse text differs");
    if (first.length !== 2 || first[1].start !== false) throw new Error("Verse line break missing");
    const notes = first.flatMap(verse => verse.content.filter(node => node.kind === "note"));
    if (notes.length !== 2 || notes[0].caller !== "+" || notes[1].caller !== null) throw new Error("Footnotes differ");
  `;
  execFileSync(
    process.execPath,
    [
      "--no-strip-types",
      "--input-type=module",
      "--eval",
      `import { readFileSync } from "node:fs";\n${imports}\n${assertion}`,
    ],
    { cwd: consumer, stdio: "inherit" },
  );

  writeFileSync(
    join(consumer, "consumer.ts"),
    `${imports}\n${entries.map((_, i) => `void entry${i};`).join("\n")}\nvoid entry0.fromFreeUseBible;\nvoid entry0.parseUsfmRef;\n`,
  );
  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        module: "NodeNext",
        moduleResolution: "NodeNext",
        strict: true,
        noEmit: true,
        types: [],
      },
      include: ["consumer.ts"],
    }),
  );
  execFileSync(
    process.execPath,
    [
      fileURLToPath(import.meta.resolve("typescript/bin/tsc")),
      "-p",
      join(consumer, "tsconfig.json"),
    ],
    { cwd: consumer, stdio: "inherit" },
  );

  const installed = JSON.parse(
    readFileSync(join(consumer, "node_modules/@bible-atlas/bible-core/package.json"), "utf8"),
  );
  if (Object.keys(installed.exports).length !== entries.length)
    throw new Error("Update packed consumer coverage for the public exports");
  console.log("Packed package imports and declarations passed in an independent consumer.");
} finally {
  rmSync(stale, { force: true });
  rmSync(temp, { recursive: true, force: true });
}
