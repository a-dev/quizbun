import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { walk } from "../scripts/lib.mjs";
import { analyzeLayerOrder } from "../scripts/layer-analysis.mjs";
import { auditColorTokens } from "../scripts/audit-colors.mjs";

test("project discovery excludes agent fixtures, build output, and Storybook's separate entry", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-discovery-"));
  try {
    for (const dir of [
      "src",
      ".agents/skills/fixtures",
      ".storybook",
      ".astro",
      "storybook-static",
    ]) {
      await mkdir(path.join(root, dir), { recursive: true });
      await writeFile(path.join(root, dir, "entry.mjs"), "");
    }
    assert.deepEqual(
      (await walk(root, () => true)).map((file) => path.relative(root, file)),
      ["src/entry.mjs"],
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("global CSS follows quoted URL imports and the recorded theme owner", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-theme-owner-"));
  try {
    const entryPath = path.join(root, "index.css");
    await writeFile(entryPath, '@import url("./theme.css");');
    await writeFile(
      path.join(root, "theme.css"),
      '@layer base; html { color-scheme: light dark; } html[data-theme="dark"] { color-scheme: dark; }',
    );
    const layers = await analyzeLayerOrder({ entryPath, root });
    assert.deepEqual(layers.order, ["base"]);
    assert.deepEqual(layers.unknownImports, []);
    const result = await auditColorTokens({
      root,
      appRoot: root,
      globalCss: "",
      profile: {
        appRoot: ".",
        colorTokens: {
          enabled: true,
          themeOwner: "theme.css",
          themeAttribute: "data-theme",
          modes: ["system", "dark"],
          paletteFiles: [],
          semanticFiles: [],
        },
      },
    });
    assert.equal(result.findings.find((f) => f.id === "colors.color-scheme").status, "aligned");
    assert.equal(result.findings.find((f) => f.id === "colors.theme-mode.dark").status, "aligned");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
