import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  BASE_HARNESS_FILES,
  OXLINT_HARNESS_FILES,
  OXLINT_SCRIPT_FILES,
  SCRIPT_ROOT_FILES,
} from "../scripts/setup.mjs";

const SKILL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHIPPED_ENTRIES = ["SKILL.md", "versions.json", "scripts", "harness", "assets"];

async function installSkillCopy(workspace) {
  const skillDir = path.join(workspace, "skills", "css-modules-setup");
  await mkdir(skillDir, { recursive: true });
  for (const entry of SHIPPED_ENTRIES) {
    await cp(path.join(SKILL_ROOT, entry), path.join(skillDir, entry), { recursive: true });
  }
  return skillDir;
}

async function copyFixtureWithoutDependencies(workspace) {
  const project = path.join(workspace, "fixture");
  await cp(path.join(SKILL_ROOT, "fixtures", "vite-react"), project, {
    recursive: true,
    filter: (source) => !source.split(path.sep).includes("node_modules"),
  });
  return project;
}

function runScript(skillDir, script, args) {
  return spawnSync(process.execPath, [path.join(skillDir, "scripts", script), ...args], {
    cwd: path.dirname(skillDir),
    encoding: "utf8",
  });
}

test("read-only and planning commands run from an installed copy with no node_modules", async (t) => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), "css-modules-installed-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const skillDir = await installSkillCopy(workspace);
  const project = await copyFixtureWithoutDependencies(workspace);

  const greenfield = path.join(workspace, "greenfield");
  await mkdir(greenfield);
  await writeFile(
    path.join(greenfield, "package.json"),
    JSON.stringify({ name: "greenfield", private: true, devDependencies: { vite: "8.3.8" } }),
  );
  await writeFile(path.join(greenfield, "package-lock.json"), "{}\n");
  await cp(
    path.join(SKILL_ROOT, "assets", "css-modules.compact.example.json"),
    path.join(greenfield, "compact-profile.json"),
  );

  const invocations = [
    ["audit.mjs", ["--root", project, "--format", "json"]],
    ["contract.mjs", ["--root", project, "--format", "json"]],
    ["setup.mjs", ["show-config", "--root", project, "--format", "json"]],
    ["setup.mjs", ["audit", "--root", project, "--format", "json"]],
    ["setup.mjs", ["verify", "--root", project, "--format", "json"]],
    [
      "setup.mjs",
      [
        "bootstrap",
        "--root",
        greenfield,
        "--profile-source",
        "compact-profile.json",
        "--format",
        "json",
      ],
    ],
  ];

  for (const [script, args] of invocations) {
    const label = `${script} ${args[0]}`;
    const result = runScript(skillDir, script, args);
    assert.doesNotMatch(
      result.stderr,
      /ERR_MODULE_NOT_FOUND/,
      `${label} loads only bundled modules`,
    );
    assert.equal(result.status, 0, `${label} exits 0: ${result.stderr}`);
    assert.doesNotThrow(() => JSON.parse(result.stdout), `${label} prints JSON`);
  }
});

test("files setup copies into a project import only other copied files", async () => {
  const shipped = new Set([
    ...[...SCRIPT_ROOT_FILES, ...OXLINT_SCRIPT_FILES].map((name) => `scripts/${name}`),
    ...[...BASE_HARNESS_FILES, ...OXLINT_HARNESS_FILES].map((name) => `harness/${name}`),
  ]);
  for (const file of shipped) {
    const source = await readFile(path.join(SKILL_ROOT, file), "utf8");
    for (const [, specifier] of source.matchAll(
      /^\s*(?:import|export)\b[^"']*?from\s+["'](\.{1,2}\/[^"']+)["']/gm,
    )) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
      assert.ok(shipped.has(target), `${file} imports ${target}, which setup does not copy`);
    }
  }
});
