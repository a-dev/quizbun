import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { auditProject, exitCodeFor } from "../scripts/audit.mjs";
import { compactFromLegacy, resolveContract } from "../scripts/contract.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ASTRO_FIXTURE = path.join(SKILL_ROOT, "fixtures", "astro");
const VITE_FIXTURE = path.join(SKILL_ROOT, "fixtures", "vite-react");

async function withFixture(source, run) {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-astro-audit-"));
  try {
    await cp(source, root, {
      recursive: true,
      filter: (file) => !/[/\\](node_modules|dist|\.astro)$/.test(file),
    });
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function edit(root, relativePath, change) {
  const file = path.join(root, relativePath);
  await writeFile(file, change(await readFile(file, "utf8")));
}

function statusOf(result, id) {
  return result.findings.find((finding) => finding.id === id)?.status;
}

test("the Astro fixture audits without blockers and reads Vite options under the vite key", async () => {
  await withFixture(ASTRO_FIXTURE, async (root) => {
    const result = await auditProject({ root });
    assert.equal(exitCodeFor(result), 0);
    assert.deepEqual(result.blockingFindings, []);
    for (const id of [
      "profile.adapter-version",
      "astro.config",
      "vite.patch-css-modules",
      "vite.source-types",
      "vite.class-exports",
      "styles.global-import",
      "astro.inline-layer-order",
    ]) {
      assert.equal(statusOf(result, id), "aligned", id);
    }
  });
});

test("an Astro layout without the inline layer statement is missing it", async () => {
  await withFixture(ASTRO_FIXTURE, async (root) => {
    await edit(root, "src/layouts/Base.astro", (source) =>
      source.replace(/\s*<style is:inline>[\s\S]*?<\/style>/, ""),
    );
    const result = await auditProject({ root });
    assert.equal(statusOf(result, "astro.inline-layer-order"), "missing");
  });
});

test("an inline layer statement that disagrees with the profile is blocking drift", async () => {
  await withFixture(ASTRO_FIXTURE, async (root) => {
    await edit(root, "src/layouts/Base.astro", (source) =>
      source.replace("@layer reset, base, atoms, ui;", "@layer reset, atoms, base, ui;"),
    );
    const result = await auditProject({ root });
    assert.equal(statusOf(result, "astro.inline-layer-order"), "drifted");
    assert.ok(result.blockingFindings.some(({ id }) => id === "astro.inline-layer-order"));
  });
});

test("an Astro config without vite options is missing every Vite setting", async () => {
  await withFixture(ASTRO_FIXTURE, async (root) => {
    await writeFile(
      path.join(root, "astro.config.mjs"),
      'import { defineConfig } from "astro/config";\n\nexport default defineConfig({});\n',
    );
    const result = await auditProject({ root });
    assert.equal(statusOf(result, "astro.config"), "aligned");
    assert.equal(statusOf(result, "vite.patch-css-modules"), "missing");
    assert.equal(statusOf(result, "vite.class-exports"), "missing");
  });
});

test("dynamic vite options in an Astro config are not statically verifiable", async () => {
  await withFixture(ASTRO_FIXTURE, async (root) => {
    await writeFile(
      path.join(root, "astro.config.mjs"),
      'import { defineConfig } from "astro/config";\nimport viteOptions from "./vite-options.mjs";\n\n' +
        "export default defineConfig({ vite: viteOptions });\n",
    );
    const result = await auditProject({ root });
    assert.equal(statusOf(result, "vite.patch-css-modules"), "not-verifiable");
  });
});

test("an Astro profile without an Astro config reports the config as missing", async () => {
  await withFixture(ASTRO_FIXTURE, async (root) => {
    await rm(path.join(root, "astro.config.mjs"));
    const result = await auditProject({ root });
    assert.equal(statusOf(result, "astro.config"), "missing");
    assert.match(
      result.findings.find(({ id }) => id === "vite.patch-css-modules").detail,
      /Astro config/,
    );
  });
});

test("the Vite + React fixture is not asked for an Astro inline layer statement", async () => {
  await withFixture(VITE_FIXTURE, async (root) => {
    const result = await auditProject({ root });
    assert.equal(statusOf(result, "astro.inline-layer-order"), undefined);
    assert.equal(statusOf(result, "vite.config"), "aligned");
  });
});

test("a legacy Astro profile migrates to the astro@1 preset losslessly", async () => {
  const compact = JSON.parse(
    await readFile(path.join(ASTRO_FIXTURE, ".agents/css-modules.json"), "utf8"),
  );
  const facts = { appRoot: ".", packageManager: "npm", packageScripts: {} };
  const legacy = resolveContract(compact, { discoveredFacts: facts }).profile;
  const migrated = compactFromLegacy(legacy);
  assert.equal(migrated.preset, "astro@1");
  assert.deepEqual(resolveContract(migrated, { discoveredFacts: facts }).profile, legacy);
});
