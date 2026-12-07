import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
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
import { test } from "node:test";
import {
  coreName,
  createReleaseTree,
  RELEASE_DOCS,
  releaseManifest,
  verifyReleaseTree,
} from "./release-tree.mjs";

for (const [name, license] of [
  ["missing", undefined],
  ["whitespace-only", " \n\t"],
]) {
  test(`release verification rejects a ${name} LICENSE`, () => {
    const temp = mkdtempSync(join(tmpdir(), "release-license-"));

    try {
      writeFileSync(join(temp, "package.json"), JSON.stringify({ name: coreName, exports: {} }));

      for (const doc of RELEASE_DOCS.filter((doc) => doc !== "LICENSE")) {
        const path = join(temp, doc);
        mkdirSync(join(path, ".."), { recursive: true });
        writeFileSync(path, "content");
      }

      if (license !== undefined) writeFileSync(join(temp, "LICENSE"), license);

      if (license === undefined) assert.throws(() => verifyReleaseTree(temp));
      else assert.throws(() => verifyReleaseTree(temp), /Empty release document: LICENSE/);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
}

test("unknown package exits nonzero without leaving a release", () => {
  const temp = mkdtempSync(join(tmpdir(), "release-invalid-"));

  try {
    const out = join(temp, "release");

    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./release-tree.mjs", import.meta.url)), "unknown", "--out", out],
      { encoding: "utf8" },
    );

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown or unsupported package/);
    assert.equal(existsSync(out), false);
    assert.deepEqual(readdirSync(temp), []);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
  test(`${field} rejects workspace protocols before producing any output`, () => {
    const temp = mkdtempSync(join(tmpdir(), "release-workspace-"));

    try {
      const packageDir = join(temp, "packages/bible-core");
      mkdirSync(packageDir, { recursive: true });

      writeFileSync(
        join(packageDir, "package.json"),
        JSON.stringify({ name: coreName, [field]: { sibling: "workspace:*" } }),
      );

      assert.throws(
        () => createReleaseTree(coreName, join(temp, "release"), temp),
        new RegExp(`Unsupported ${field}`),
      );

      assert.equal(existsSync(join(temp, "release")), false);
      assert.deepEqual(readdirSync(temp), ["packages"]);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
}

test("release metadata preserves consumer fields and removes all scripts and dev dependencies", () => {
  const manifest = {
    name: coreName,
    dependencies: { external: "^1.0.0" },
    scripts: { prepare: "build", preinstall: "build", test: "test" },
    devDependencies: { typescript: "*" },
  };

  assert.deepEqual(releaseManifest(manifest), {
    name: coreName,
    dependencies: { external: "^1.0.0" },
  });

  assert.ok(manifest.scripts.prepare);
});

test("an existing output is preserved", () => {
  const temp = mkdtempSync(join(tmpdir(), "release-existing-"));

  try {
    writeFileSync(join(temp, "keep"), "keep");
    assert.throws(() => createReleaseTree(coreName, temp), /already exists/);
    assert.deepEqual(readdirSync(temp), ["keep"]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("trusted release tool packs the selected source root", () => {
  const temp = mkdtempSync(join(tmpdir(), "release-source-root-"));

  try {
    const source = join(temp, "historical-source");
    const packageDir = join(source, "packages/bible-core");
    const packed = join(temp, "packed/package");
    const bin = join(temp, "bin");
    const manifest = JSON.stringify({ name: coreName, version: "0.3.7", exports: {} });

    mkdirSync(packageDir, { recursive: true });
    mkdirSync(packed, { recursive: true });
    mkdirSync(bin);
    writeFileSync(join(packageDir, "package.json"), manifest);
    writeFileSync(join(packed, "package.json"), manifest);

    for (const doc of RELEASE_DOCS) {
      mkdirSync(join(packed, doc, ".."), { recursive: true });
      writeFileSync(join(packed, doc), `Historical ${doc}`);
    }

    const archive = join(temp, "fixture.tgz");

    execFileSync("tar", ["-czf", archive, "-C", join(temp, "packed"), "package"]);
    writeFileSync(join(bin, "pnpm"), '#!/bin/sh\ncp "$FIXTURE_ARCHIVE" "$3/fixture.tgz"\n');
    chmodSync(join(bin, "pnpm"), 0o755);
    const output = join(temp, "out");

    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL("./release-tree.mjs", import.meta.url)),
        coreName,
        "--root",
        source,
        "--out",
        output,
      ],
      {
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FIXTURE_ARCHIVE: archive },
        encoding: "utf8",
      },
    );

    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(readFileSync(join(output, "package.json"), "utf8")).version, "0.3.7");
    assert.equal(readFileSync(join(output, "README.md"), "utf8"), "Historical README.md");
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
