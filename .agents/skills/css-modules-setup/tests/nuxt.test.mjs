import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { auditProject, exitCodeFor } from "../scripts/audit.mjs";
import { compactFromLegacy, resolveContract } from "../scripts/contract.mjs";
import { planSetup } from "../scripts/setup.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const NUXT_FIXTURE = path.join(SKILL_ROOT, "fixtures", "nuxt");
const FACTS = { appRoot: ".", packageManager: "npm", packageScripts: {} };
const GLOBAL_ENTRY = '"~/assets/styles/global.css"';

async function withFixture(run) {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-nuxt-audit-"));
  try {
    await cp(NUXT_FIXTURE, root, {
      recursive: true,
      filter: (file) => !/[/\\](node_modules|\.nuxt|\.output)$/.test(file),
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

function findingOf(result, id) {
  return result.findings.find((finding) => finding.id === id);
}

function isBlocking(result, id) {
  return result.blockingFindings.some((finding) => finding.id === id);
}

test("the Nuxt fixture audits without blockers", async () => {
  await withFixture(async (root) => {
    const result = await auditProject({ root });
    assert.equal(exitCodeFor(result), 0);
    assert.deepEqual(result.blockingFindings, []);
    for (const id of [
      "profile.adapter-version",
      "nuxt.config",
      "nuxt.define-config-import",
      "vite.patch-css-modules",
      "vite.source-types",
      "vite.class-exports",
      "styles.global-import",
      "vue.style-module",
    ]) {
      assert.equal(findingOf(result, id)?.status, "aligned", id);
    }
  });
});

for (const entry of [
  '"@/assets/styles/global.css"',
  '"~~/app/assets/styles/global.css"',
  '"./app/assets/styles/global.css"',
]) {
  test(`a ${entry} entry in nuxt.config css resolves to the global stylesheet`, async () => {
    await withFixture(async (root) => {
      await edit(root, "nuxt.config.ts", (source) => source.replace(GLOBAL_ENTRY, entry));
      const result = await auditProject({ root });
      assert.equal(findingOf(result, "styles.global-import").status, "aligned");
    });
  });
}

test("a global stylesheet imported from a component instead of nuxt.config css is blocking drift", async () => {
  await withFixture(async (root) => {
    await edit(root, "nuxt.config.ts", (source) => source.replace(GLOBAL_ENTRY, ""));
    await edit(root, "app/app.vue", (source) =>
      source.replace(
        'import local from "./unlayered-probe.module.css";',
        '$&\nimport "#styles/global.css";',
      ),
    );
    const result = await auditProject({ root });
    const finding = findingOf(result, "styles.global-import");
    assert.equal(finding.status, "drifted");
    assert.deepEqual(finding.actual, { "nuxt.config.css": 0, sourceImports: 1 });
    assert.ok(isBlocking(result, "styles.global-import"));
  });
});

test("a global stylesheet both listed in nuxt.config css and imported is blocking drift", async () => {
  await withFixture(async (root) => {
    await edit(root, "app/app.vue", (source) =>
      source.replace('<script setup lang="ts">', '$&\nimport "#styles/global.css";'),
    );
    const result = await auditProject({ root });
    assert.deepEqual(findingOf(result, "styles.global-import").actual, {
      "nuxt.config.css": 1,
      sourceImports: 1,
    });
    assert.ok(isBlocking(result, "styles.global-import"));
  });
});

test("a nuxt.config without a css array reports the global stylesheet as missing", async () => {
  await withFixture(async (root) => {
    await edit(root, "nuxt.config.ts", (source) => source.replace(/^ {2}css: .*\n/m, ""));
    const result = await auditProject({ root });
    assert.equal(findingOf(result, "styles.global-import").status, "missing");
  });
});

test("an auto-imported defineNuxtConfig is non-blocking drift and hides the Vite settings", async () => {
  await withFixture(async (root) => {
    await edit(root, "nuxt.config.ts", (source) =>
      source.replace('import { defineNuxtConfig } from "nuxt/config";\n', ""),
    );
    const result = await auditProject({ root });
    assert.equal(findingOf(result, "nuxt.define-config-import").status, "drifted");
    assert.ok(!isBlocking(result, "nuxt.define-config-import"));
    assert.equal(findingOf(result, "vite.patch-css-modules").status, "not-verifiable");
    assert.equal(findingOf(result, "styles.global-import").status, "not-verifiable");
  });
});

test("a <style module> block in a Nuxt .vue file is blocking drift", async () => {
  await withFixture(async (root) => {
    await edit(root, "app/app.vue", (source) =>
      source.concat("\n<style module>\n.inline { color: red; }\n</style>\n"),
    );
    const result = await auditProject({ root });
    assert.deepEqual(findingOf(result, "vue.style-module").actual, ["app/app.vue"]);
    assert.ok(isBlocking(result, "vue.style-module"));
  });
});

test("a legacy Nuxt profile migrates to the nuxt@1 preset losslessly", async () => {
  const compact = JSON.parse(
    await readFile(path.join(NUXT_FIXTURE, ".agents/css-modules.json"), "utf8"),
  );
  const legacy = resolveContract(compact, { discoveredFacts: FACTS }).profile;
  const migrated = compactFromLegacy(legacy);
  assert.equal(migrated.preset, "nuxt@1");
  assert.deepEqual(resolveContract(migrated, { discoveredFacts: FACTS }).profile, legacy);
});

test("bootstrap renders a cssVars helper typed with Vue's CSSProperties for Nuxt", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-nuxt-setup-"));
  try {
    for (const file of ["package.json", "nuxt.config.ts", "tsconfig.json", "app/app.vue"]) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await cp(path.join(NUXT_FIXTURE, file), path.join(root, file));
    }
    await writeFile(path.join(root, "package-lock.json"), "{}\n");
    await cp(
      path.join(NUXT_FIXTURE, ".agents/css-modules.json"),
      path.join(root, "selected-profile.json"),
    );
    await writeFile(
      path.join(root, "setup-inputs.json"),
      JSON.stringify({
        sharedModules: { atoms: { className: "cluster", declarations: "display: flex;" } },
      }),
    );
    const plan = await planSetup({
      root,
      mode: "bootstrap",
      profileSource: "selected-profile.json",
      inputsPath: "setup-inputs.json",
    });
    assert.equal(
      plan.status,
      "ready",
      JSON.stringify(plan.compatibility?.findings ?? plan, null, 1),
    );
    const helper = plan.changes.find(({ path: file }) => file.endsWith("lib/css-vars.ts"));
    assert.ok(helper, "css-vars.ts is planned");
    assert.match(helper.content, /import type \{ CSSProperties \} from "vue";/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
