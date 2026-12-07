import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const workflow = readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8");

function shellFor(name) {
  const start = workflow.indexOf(`      - name: ${name}\n`);
  if (start < 0) throw new Error(`Missing workflow step: ${name}`);
  const run = workflow.indexOf("        run: |\n", start);
  const nextStep = workflow.indexOf("\n      - ", start + 1);
  if (run < 0 || (nextStep >= 0 && run > nextStep)) throw new Error(`Missing script: ${name}`);

  const script = workflow.slice(
    run + "        run: |\n".length,
    nextStep < 0 ? undefined : nextStep,
  );

  return script.replace(/^          /gm, "");
}

test("workflow input guard rejects missing attestation and malformed source", () => {
  const script = shellFor("Require main and completed rights review");

  const base = {
    ...process.env,
    WORKFLOW_REF: "refs/heads/main",
    RIGHTS_REVIEWED: "true",
    SOURCE_SHA: "a".repeat(40),
  };

  for (const [env, status] of [
    [base, 0],
    [{ ...base, RIGHTS_REVIEWED: "false" }, 1],
    [{ ...base, SOURCE_SHA: "short" }, 1],
    [{ ...base, WORKFLOW_REF: "refs/heads/other" }, 1],
  ]) {
    assert.equal(spawnSync("bash", ["-e", "-c", script], { env }).status, status);
  }
});

test("failed verification prevents the dependent publication job", () => {
  assert.match(workflow, /publish:\n\s+needs: \[preflight, verify\]/);
  const verify = workflow.split("\n  verify:\n")[1].split("\n  publish:\n")[0];
  const command = verify.match(/- run: (pnpm run build)/)?.[1];
  const temp = mkdtempSync(join(tmpdir(), "release-gate-test-"));

  try {
    assert.ok(command);
    writeFileSync(join(temp, "pnpm"), "#!/bin/sh\nexit 29\n");
    chmodSync(join(temp, "pnpm"), 0o755);

    const result = spawnSync("bash", ["-e", "-c", command], {
      env: { ...process.env, PATH: `${temp}:${process.env.PATH}` },
    });

    assert.equal(result.status, 29);
    // GitHub skips a job when a required job fails; this does not emulate Actions itself.
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

for (const fail of [false, true]) {
  test(`hosted verification ${fail ? "failure is reported as unverified" : "success is reported"}`, () => {
    const temp = mkdtempSync(join(tmpdir(), "release-workflow-test-"));

    try {
      const preload = join(temp, "preload.cjs");
      const summary = join(temp, "summary");
      const token = "test-secret-only";

      writeFileSync(
        join(temp, "release.json"),
        JSON.stringify({ tag: "bible-core-v1.0.0", artifact: "a".repeat(40), version: "1.0.0" }),
      );

      writeFileSync(
        preload,
        `
        const cp = require('node:child_process');
        const run = cp.execFileSync;
        cp.execFileSync = function(command, args, options) {
          if (command === 'node' && args[0].endsWith('/verify-git-release.mjs')) {
            if (!process.env.GIT_ASKPASS || process.env.GIT_TERMINAL_PROMPT !== '0') throw Error('missing isolated credentials');
            if (args[1].includes(process.env.GH_TOKEN)) throw Error('token in URL');
            const answer = run(process.env.GIT_ASKPASS, ['Password:'], {encoding: 'utf8'}).trim();
            if (answer !== process.env.GH_TOKEN) throw Error('askpass failed');
            if (process.env.FIXTURE_FAIL === 'true') throw Error('hosted install failed');
            return '';
          }
          return run(command, args, options);
        };
      `,
      );

      const result = spawnSync("bash", ["-e", "-c", shellFor("Verify hosted tag")], {
        env: {
          ...process.env,
          RUNNER_TEMP: temp,
          GITHUB_STEP_SUMMARY: summary,
          REPOSITORY: "fixture/repo",
          GH_TOKEN: token,
          FIXTURE_FAIL: String(fail),
          NODE_OPTIONS: `--require=${preload}`,
        },
        encoding: "utf8",
      });

      assert.equal(result.status === 0, !fail);
      assert.doesNotMatch(result.stdout + result.stderr, new RegExp(token));

      assert.match(
        readFileSync(summary, "utf8"),
        fail
          ? /published tag is unverified; do not move it/
          : /Hosted consumer verification passed/,
      );
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
}
