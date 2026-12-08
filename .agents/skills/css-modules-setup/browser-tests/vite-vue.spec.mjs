import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { requireFixtureModules } from "./fixture-modules.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIXTURE_ROOT = path.join(SKILL_ROOT, "fixtures", "vite-vue");
const FIXTURE_MODULES = path.join(FIXTURE_ROOT, "node_modules");
const BIN = (name) => path.join(FIXTURE_MODULES, ".bin", name);

function run(command, args, cwd) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => resolve({ code, output }));
  });
}

async function waitForUrl(url, child) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`vite exited with ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`vite did not serve ${url}`);
}

async function copyFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-vite-vue-"));
  const fixture = path.join(root, "fixture");
  await cp(FIXTURE_ROOT, fixture, {
    recursive: true,
    filter: (source) => !/[/\\](node_modules|dist)$/.test(source),
  });
  await symlink(FIXTURE_MODULES, path.join(fixture, "node_modules"), "dir");
  return { root, fixture };
}

async function edit(file, change) {
  await writeFile(file, change(await readFile(file, "utf8")));
}

async function assertPortFree(url) {
  try {
    await fetch(url);
  } catch {
    return;
  }
  throw new Error(`${url} is already served by another process`);
}

async function startVite({ mode, port, importGlobalLast = false }) {
  const url = `http://127.0.0.1:${port}/`;
  await assertPortFree(url);
  const { root, fixture } = await copyFixture();
  if (importGlobalLast) {
    await edit(path.join(fixture, "src/main.ts"), (source) =>
      source.replace('import "#styles/global.css";\n', "").concat('import "#styles/global.css";\n'),
    );
  }
  if (mode === "production") {
    const build = await run(BIN("vite"), ["build"], fixture);
    if (build.code !== 0) throw new Error(`vite build failed:\n${build.output}`);
  }
  const args = mode === "production" ? ["preview"] : [];
  const child = spawn(
    BIN("vite"),
    [...args, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: fixture, stdio: "ignore" },
  );
  await waitForUrl(url, child);
  return {
    url,
    async close() {
      child.kill("SIGTERM");
      await rm(root, { recursive: true, force: true });
    },
  };
}

requireFixtureModules(FIXTURE_MODULES, "css:vue:install");

for (const [mode, port] of [
  ["development", 4401],
  ["production", 4402],
]) {
  test(`vite-vue ${mode} keeps the declared layer order and lets unlayered modules win`, async ({
    page,
  }) => {
    const server = await startVite({ mode, port });
    try {
      await page.goto(server.url);
      await expect(page.locator('[data-probe="layered"]')).toHaveCSS("color", "rgb(255, 0, 0)");
      await expect(page.locator('[data-probe="unlayered-wins"]')).toHaveCSS(
        "color",
        "rgb(0, 128, 0)",
      );
      await expect(page.locator('[data-probe="css-vars"]')).toHaveAttribute(
        "style",
        /--probe-gap:\s*4px/,
      );
    } finally {
      await server.close();
    }
  });
}

test("vite-vue production lets base beat atoms when main.ts imports the global stylesheet last", async ({
  page,
}) => {
  const server = await startVite({ mode: "production", port: 4403, importGlobalLast: true });
  try {
    await page.goto(server.url);
    await expect(page.locator('[data-probe="layered"]')).toHaveCSS("color", "rgb(0, 0, 255)");
  } finally {
    await server.close();
  }
});

test("vue-tsc rejects an unknown CSS Module key in a template", async () => {
  const { root, fixture } = await copyFixture();
  try {
    const generate = await run(BIN("vite-css-modules"), [], fixture);
    expect(generate.code, generate.output).toBe(0);
    const clean = await run(BIN("vue-tsc"), ["--noEmit"], fixture);
    expect(clean.code, clean.output).toBe(0);

    await edit(path.join(fixture, "src/App.vue"), (source) =>
      source.replace(':class="local.probe"', ':class="local.missingKey"'),
    );
    const broken = await run(BIN("vue-tsc"), ["--noEmit"], fixture);
    expect(broken.code).not.toBe(0);
    expect(broken.output).toMatch(/Property 'missingKey' does not exist/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
