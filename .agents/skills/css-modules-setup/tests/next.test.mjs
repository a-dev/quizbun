import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { auditProject, exitCodeFor } from "../scripts/audit.mjs";
import { checkProject } from "../scripts/check.mjs";
import { compactFromLegacy, resolveContract } from "../scripts/contract.mjs";
import { planSetup } from "../scripts/setup.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const NEXT_FIXTURE = path.join(SKILL_ROOT, "fixtures", "next");
const FACTS = { appRoot: ".", packageManager: "npm", packageScripts: {} };
const GENERATE = 'tcm --pattern \\"app/**/*.module.css\\" --silent';

async function withFixture(run) {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-next-audit-"));
  try {
    await cp(NEXT_FIXTURE, root, {
      recursive: true,
      filter: (file) => !/[/\\](node_modules|\.next)$/.test(file),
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

test("the Next.js fixture audits without blockers and without a next.config", async () => {
  await withFixture(async (root) => {
    const result = await auditProject({ root });
    assert.equal(exitCodeFor(result), 0);
    assert.deepEqual(result.blockingFindings, []);
    for (const id of [
      "profile.adapter-version",
      "next.config",
      "next.declarations",
      "styles.global-import",
      "layers.order",
      "ci.css-order",
    ]) {
      assert.equal(findingOf(result, id)?.status, "aligned", id);
    }
    assert.equal(findingOf(result, "vite.patch-css-modules"), undefined);
  });
});

test("a next.config needs no CSS Module settings, but two configs are ambiguous", async () => {
  await withFixture(async (root) => {
    await writeFile(path.join(root, "next.config.ts"), "export default {};\n");
    assert.equal(findingOf(await auditProject({ root }), "next.config").status, "aligned");

    await writeFile(path.join(root, "next.config.mjs"), "export default {};\n");
    const result = await auditProject({ root });
    assert.equal(findingOf(result, "next.config").status, "ambiguous");
    assert.ok(isBlocking(result, "next.config"));
  });
});

for (const flag of ["--camelCase", "-c"]) {
  test(`tcm ${flag} is blocking drift because Turbopack exports class keys as written`, async () => {
    await withFixture(async (root) => {
      await edit(root, "package.json", (source) =>
        source.replace(GENERATE, `${GENERATE.replace(" --silent", "")} ${flag} --silent`),
      );
      const result = await auditProject({ root });
      assert.equal(findingOf(result, "next.declarations").status, "drifted");
      assert.ok(isBlocking(result, "next.declarations"));
    });
  });
}

test("a css:generate script without typed-css-modules is not verifiable", async () => {
  await withFixture(async (root) => {
    await edit(root, "package.json", (source) =>
      source.replace(GENERATE, "vite-css-modules --config vite.config.ts"),
    );
    const result = await auditProject({ root });
    assert.equal(findingOf(result, "next.declarations").status, "not-verifiable");
    assert.ok(!isBlocking(result, "next.declarations"));
  });
});

test("Next.js class-pattern accepts camelCase and rejects kebab-case authored classes", async () => {
  await withFixture(async (root) => {
    await edit(root, ".agents/css-modules.json", (source) => {
      const profile = JSON.parse(source);
      profile.checks = "error";
      profile.sharedApi.modules[0].publicClasses = ["cluster", "layerProbe"];
      return JSON.stringify(profile);
    });
    const classPattern = async () =>
      (await checkProject({ root })).findings.filter(
        ({ ruleId }) => ruleId === "css-modules/class-pattern",
      );
    assert.deepEqual(await classPattern(), []);

    await edit(root, "app/unlayered-probe.module.css", (source) =>
      source.concat(".variant-ghost {\n  color: rgb(0 0 0);\n}\n"),
    );
    const [kebab, ...rest] = await classPattern();
    assert.equal(rest.length, 0);
    assert.equal(kebab.file, "app/unlayered-probe.module.css");
    assert.match(kebab.message, /\.variant-ghost must use camelCase/);
  });
});

test("a legacy Next.js profile migrates to the next@1 preset losslessly", async () => {
  const compact = JSON.parse(
    await readFile(path.join(NEXT_FIXTURE, ".agents/css-modules.json"), "utf8"),
  );
  const legacy = resolveContract(compact, { discoveredFacts: FACTS }).profile;
  const migrated = compactFromLegacy(legacy);
  assert.equal(migrated.preset, "next@1");
  assert.deepEqual(resolveContract(migrated, { discoveredFacts: FACTS }).profile, legacy);
});

test("bootstrap installs typed-css-modules and renders a React cssVars helper for Next.js", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-next-setup-"));
  try {
    for (const file of ["package.json", "tsconfig.json", "app/layout.tsx", "app/page.tsx"]) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await cp(path.join(NEXT_FIXTURE, file), path.join(root, file));
    }
    await writeFile(path.join(root, "package-lock.json"), "{}\n");
    await cp(
      path.join(NEXT_FIXTURE, ".agents/css-modules.json"),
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
    assert.deepEqual(plan.dependencies, ["typed-css-modules"]);
    const helper = plan.changes.find(({ path: file }) => file.endsWith("lib/css-vars.ts"));
    assert.ok(helper, "css-vars.ts is planned");
    assert.match(helper.content, /import type \{ CSSProperties \} from "react";/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
