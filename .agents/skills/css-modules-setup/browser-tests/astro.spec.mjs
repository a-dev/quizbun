import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { requireFixtureModules } from "./fixture-modules.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIXTURE_ROOT = path.join(SKILL_ROOT, "fixtures", "astro");
const FIXTURE_MODULES = path.join(FIXTURE_ROOT, "node_modules");
const INLINE_LAYER_ORDER = /\s*<style is:inline>[\s\S]*?<\/style>/;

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
    if (child.exitCode !== null) throw new Error(`astro exited with ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`astro did not serve ${url}`);
}

async function startAstro({ mode, port, removeInlineLayerOrder = false }) {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-astro-"));
  const fixture = path.join(root, "fixture");
  await cp(FIXTURE_ROOT, fixture, {
    recursive: true,
    filter: (source) => !/[/\\](node_modules|dist|\.astro)$/.test(source),
  });
  await symlink(FIXTURE_MODULES, path.join(fixture, "node_modules"), "dir");
  if (removeInlineLayerOrder) {
    const layout = path.join(fixture, "src/layouts/Base.astro");
    await writeFile(layout, (await readFile(layout, "utf8")).replace(INLINE_LAYER_ORDER, ""));
  }
  const astro = path.join(FIXTURE_MODULES, ".bin", "astro");
  if (mode === "production") {
    const build = await run(astro, ["build"], fixture);
    if (build.code !== 0) throw new Error(`astro build failed:\n${build.output}`);
  }
  // Astro backgrounds dev and preview servers when it detects an agent;
  // --ignore-lock keeps this one in the foreground so close() can stop it.
  const command = mode === "production" ? "preview" : "dev";
  const child = spawn(
    astro,
    [command, "--ignore-lock", "--host", "127.0.0.1", "--port", String(port)],
    { cwd: fixture, stdio: "ignore" },
  );
  const url = `http://127.0.0.1:${port}/`;
  await waitForUrl(url, child);
  return {
    url,
    async close() {
      child.kill("SIGTERM");
      await rm(root, { recursive: true, force: true });
    },
  };
}

requireFixtureModules(FIXTURE_MODULES, "css:astro:install");

for (const [mode, port] of [
  ["development", 4391],
  ["production", 4392],
]) {
  test(`astro ${mode} keeps the declared layer order when a page imports modules before the layout`, async ({
    page,
  }) => {
    const server = await startAstro({ mode, port });
    try {
      await page.goto(server.url);
      await expect(page.locator('[data-probe="layered"]')).toHaveCSS("color", "rgb(255, 0, 0)");
      await expect(page.locator('[data-probe="unlayered-wins"]')).toHaveCSS(
        "color",
        "rgb(0, 128, 0)",
      );
    } finally {
      await server.close();
    }
  });
}

test("astro production lets base beat atoms without the inline layer order statement", async ({
  page,
}) => {
  const server = await startAstro({ mode: "production", port: 4393, removeInlineLayerOrder: true });
  try {
    await page.goto(server.url);
    await expect(page.locator('[data-probe="layered"]')).toHaveCSS("color", "rgb(0, 0, 255)");
  } finally {
    await server.close();
  }
});
