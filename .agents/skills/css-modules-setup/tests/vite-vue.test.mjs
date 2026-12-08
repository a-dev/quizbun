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
const VUE_FIXTURE = path.join(SKILL_ROOT, "fixtures", "vite-vue");
const REACT_FIXTURE = path.join(SKILL_ROOT, "fixtures", "vite-react");
const FACTS = { appRoot: ".", packageManager: "npm", packageScripts: {} };

async function withFixture(source, run) {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-vite-vue-audit-"));
  try {
    await cp(source, root, {
      recursive: true,
      filter: (file) => !/[/\\](node_modules|dist)$/.test(file),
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

async function fixtureLegacyProfile() {
  const compact = JSON.parse(
    await readFile(path.join(VUE_FIXTURE, ".agents/css-modules.json"), "utf8"),
  );
  return resolveContract(compact, { discoveredFacts: FACTS }).profile;
}

test("the Vite + Vue fixture audits without blockers", async () => {
  await withFixture(VUE_FIXTURE, async (root) => {
    const result = await auditProject({ root });
    assert.equal(exitCodeFor(result), 0);
    assert.deepEqual(result.blockingFindings, []);
    for (const id of [
      "profile.adapter-version",
      "vite.config",
      "vite.patch-css-modules",
      "vite.source-types",
      "vite.class-exports",
      "styles.global-import",
      "vue.style-module",
    ]) {
      assert.equal(findingOf(result, id)?.status, "aligned", id);
    }
    // Subpath imports are the strongest alias evidence the static audit accepts.
    assert.equal(findingOf(result, "alias.bare").status, "not-verifiable");
  });
});

for (const tag of [
  "<style module>",
  '<style module="classes" lang="css">',
  "<style scoped module>",
]) {
  test(`a ${tag} block in a .vue file is blocking drift`, async () => {
    await withFixture(VUE_FIXTURE, async (root) => {
      await edit(root, "src/App.vue", (source) =>
        source.concat(`\n${tag}\n.inline { color: red; }\n</style>\n`),
      );
      const result = await auditProject({ root });
      const finding = findingOf(result, "vue.style-module");
      assert.equal(finding.status, "drifted");
      assert.deepEqual(finding.actual, ["src/App.vue"]);
      assert.ok(result.blockingFindings.some(({ id }) => id === "vue.style-module"));
    });
  });
}

test("plain and scoped <style> blocks in a .vue file stay aligned", async () => {
  await withFixture(VUE_FIXTURE, async (root) => {
    await edit(root, "src/App.vue", (source) =>
      source.concat(
        '\n<style scoped lang="css" data-modules="none">\np { margin: 0; }\n</style>\n',
      ),
    );
    const result = await auditProject({ root });
    assert.equal(findingOf(result, "vue.style-module").status, "aligned");
  });
});

test("the Vite + React fixture gets no Vue style-module finding", async () => {
  await withFixture(REACT_FIXTURE, async (root) => {
    const result = await auditProject({ root });
    assert.equal(findingOf(result, "vue.style-module"), undefined);
  });
});

test("a legacy Vite + Vue profile migrates to the vite-vue@1 preset losslessly", async () => {
  const legacy = await fixtureLegacyProfile();
  const migrated = compactFromLegacy(legacy);
  assert.equal(migrated.preset, "vite-vue@1");
  assert.deepEqual(resolveContract(migrated, { discoveredFacts: FACTS }).profile, legacy);
});

test("bootstrap renders a cssVars helper typed with Vue's CSSProperties", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-vite-vue-setup-"));
  try {
    for (const file of ["package.json", "vite.config.ts", "tsconfig.json", "src/main.ts"]) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await cp(path.join(VUE_FIXTURE, file), path.join(root, file));
    }
    await writeFile(path.join(root, "package-lock.json"), "{}\n");
    await cp(
      path.join(VUE_FIXTURE, ".agents/css-modules.json"),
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
