import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { packArchive } from "../../../scripts/release-tree.mjs";

const packageDir = fileURLToPath(new URL("..", import.meta.url));
const coreDir = fileURLToPath(new URL("../../bible-core/", import.meta.url));
const temp = mkdtempSync(join(tmpdir(), "bible-text-consumer-"));

try {
  execFileSync("pnpm", ["run", "build"], { cwd: coreDir, stdio: "inherit" });
  execFileSync("pnpm", ["run", "build"], { cwd: packageDir, stdio: "inherit" });
  const coreOutput = join(temp, "core");
  const textOutput = join(temp, "text");
  mkdirSync(coreOutput);
  mkdirSync(textOutput);
  const core = packArchive(coreDir, coreOutput);
  const text = packArchive(packageDir, textOutput);
  const consumer = join(temp, "consumer");
  mkdirSync(consumer);
  const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
  const dev = manifest.devDependencies;

  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        "@bible-atlas/bible-core": `file:${core}`,
        "@bible-atlas/bible-text": `file:${text}`,
        react: dev.react,
        "react-dom": dev["react-dom"],
        "@types/react": dev["@types/react"],
        "@types/react-dom": dev["@types/react-dom"],
      },
    }),
  );

  writeFileSync(
    join(consumer, "pnpm-workspace.yaml"),
    `overrides:\n  "@bible-atlas/bible-core": ${JSON.stringify("file:" + core)}\n`,
  );

  execFileSync("pnpm", ["install", "--offline", "--ignore-scripts"], {
    cwd: consumer,
    stdio: "inherit",
  });

  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "--eval",
      `
    import { createElement } from "react";
    import { renderToString } from "react-dom/server";
    import { BibleText, BibleInlines } from "@bible-atlas/bible-text";
    import { readFileSync } from "node:fs";
    const css = readFileSync(new URL(import.meta.resolve("@bible-atlas/bible-text/styles.css")), "utf8");
    if (!css.includes(":where(")) throw new Error("Stylesheet missing");
    const passage = { book: "GEN", chapter: 1, blocks: [{ kind: "para", verses: [{ verse: 1, start: true, content: [{ kind: "text", text: "Invented" }] }] }] };
    if (!renderToString(createElement(BibleText, { passage })).includes("Invented")) throw new Error("Render failed");
    if (typeof BibleInlines !== "function") throw new Error("Inline export missing");
  `,
    ],
    { cwd: consumer, stdio: "inherit" },
  );

  writeFileSync(
    join(consumer, "consumer.tsx"),
    `
    import { BibleText, BibleInlines, type BibleTextProps, type BibleVerseTarget } from "@bible-atlas/bible-text";
    const props: BibleTextProps = { passage: { book: "GEN", chapter: 1, blocks: [] },
      onVerseClick: (target: BibleVerseTarget) => { void target.segment.offset; },
      segmentProps: () => ({ className: "selected", "data-selected": true }),
    };
    const tree = <BibleText {...props} />;
    const inline = <BibleInlines content={[{ kind: "space" }]} />;
    void [tree, inline];
  `,
  );

  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        module: "NodeNext",
        moduleResolution: "NodeNext",
        jsx: "react-jsx",
        strict: true,
        noEmit: true,
        types: [],
      },
      include: ["consumer.tsx"],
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

  console.log("Packed Bible Text imports, styles, rendering and declarations passed.");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
