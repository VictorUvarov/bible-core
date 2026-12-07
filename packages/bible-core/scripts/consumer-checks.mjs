import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = fileURLToPath(new URL("..", import.meta.url));
const packageName = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")).name;

export function verifyConsumer(consumer, sourcePackageDir = packageDir) {
  const installedDir = join(consumer, "node_modules", packageName);

  copyFileSync(
    join(sourcePackageDir, "src/adapters/__fixtures__/free-use-bible.json"),
    join(consumer, "chapter.json"),
  );

  const entries = ["", "/books", "/refs", "/passage", "/adapters/usj", "/adapters/free-use-bible"];

  const imports = entries
    .map((entry, i) => `import * as entry${i} from "${packageName}${entry}";`)
    .join("\n");

  verifyRuntime(consumer, imports);
  verifyTypes(consumer, imports, entries);
  const installed = JSON.parse(readFileSync(join(installedDir, "package.json"), "utf8"));
  if (Object.keys(installed.exports).length !== entries.length)
    throw new Error("Update packed consumer coverage for the public exports");
  const notice = readFileSync(join(installedDir, "docs/NOTICE.md"), "utf8");
  if (notice !== readFileSync(join(sourcePackageDir, "docs/NOTICE.md"), "utf8"))
    throw new Error("Installed notice differs");
}

function verifyRuntime(consumer, imports) {
  const assertion = `
    if (entry0.resolveBook !== entry1.resolveBook || entry0.fromFreeUseBible !== entry5.fromFreeUseBible) throw new Error("Root exports differ");
    if (entry1.resolveBook("JHN")?.osis !== "John") throw new Error("Book lookup failed");
    if (entry2.formatUsfmRef(entry2.parseUsfmRef("JHN.3.16")) !== "JHN.3.16") throw new Error("Reference failed");
    if (entry3.inlineText([{kind:"text", text:"test"}]) !== "test") throw new Error("Passage failed");
    if (typeof entry4.fromUsj !== "function") throw new Error("USJ adapter missing");
    if (entry0.resolveVerse !== entry3.resolveVerse || entry0.selectVerses !== entry3.selectVerses) throw new Error("Coverage root exports differ");
    const bridge = { verse: 11, start: true, identity: { start: { number: 11 }, end: { number: 12 } }, content: [{ kind: "text", text: "bridge" }] };
    const coverage = { book: "TEST", chapter: 1, blocks: [{ kind: "para", verses: [bridge] }] };
    if (entry0.resolveVerse(coverage, 12) !== bridge || entry3.selectVerses(coverage, [11, 12]).length !== 1) throw new Error("Coverage helpers failed");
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
      // Node 22 does not support this flag; keep its built-in type stripping disabled where available.
      ...(process.allowedNodeEnvironmentFlags.has("--no-strip-types") ? ["--no-strip-types"] : []),
      "--input-type=module",
      "--eval",
      `import { readFileSync } from "node:fs";\n${imports}\n${assertion}`,
    ],
    { cwd: consumer, stdio: "inherit" },
  );
}

function verifyTypes(consumer, imports, entries) {
  writeFileSync(
    join(consumer, "consumer.ts"),
    `${imports}\n${entries.map((_, i) => `void entry${i};`).join("\n")}\nvoid entry0.fromFreeUseBible;\nvoid entry0.parseUsfmRef;\nconst owner: entry0.VerseSegment | undefined = entry0.resolveVerse({ book: "TEST", chapter: 1, blocks: [] }, 12);\nconst groups: entry3.VerseSegment[][] = entry3.selectVerses({ book: "TEST", chapter: 1, blocks: [] }, [11, 12]);\nvoid owner;\nvoid groups;\n`,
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
}
