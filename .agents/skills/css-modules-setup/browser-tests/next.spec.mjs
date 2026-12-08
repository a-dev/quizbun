import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { requireFixtureModules } from "./fixture-modules.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIXTURE_ROOT = path.join(SKILL_ROOT, "fixtures", "next");
const FIXTURE_MODULES = path.join(FIXTURE_ROOT, "node_modules");
const BIN = (name) => path.join(FIXTURE_MODULES, ".bin", name);
const ENV = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };

function run(command, args, cwd) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env: ENV, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => resolve({ code, output }));
  });
}

async function waitForUrl(url, child) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`next exited with ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`next did not serve ${url}`);
}

// Turbopack compiles nothing outside its workspace root, and a symlinked
// node_modules resolves outside a temp copy. Copies live under the fixture
// without a lockfile instead, so the root and node_modules are ancestors.
const RUNS = path.join(FIXTURE_ROOT, ".runs");

async function copyFixture() {
  await mkdir(RUNS, { recursive: true });
  const root = await mkdtemp(path.join(RUNS, "run-"));
  const fixture = path.join(root, "fixture");
  const skip = new Set(["node_modules", ".next", ".runs", "package-lock.json"]);
  for (const entry of await readdir(FIXTURE_ROOT)) {
    if (skip.has(entry)) continue;
    await cp(path.join(FIXTURE_ROOT, entry), path.join(fixture, entry), {
      recursive: true,
      filter: (source) => !/\.module\.css\.d\.ts$/.test(source),
    });
  }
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

async function startNext({ mode, port, prepare }) {
  const url = `http://127.0.0.1:${port}/`;
  await assertPortFree(url);
  const { root, fixture } = await copyFixture();
  try {
    await prepare?.(fixture);
    if (mode === "production") {
      const build = await run(BIN("next"), ["build"], fixture);
      if (build.code !== 0) throw new Error(`next build failed:\n${build.output}`);
    }
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
  const listen = ["--hostname", "127.0.0.1", "--port", String(port)];
  const child = spawn(BIN("next"), [mode === "production" ? "start" : "dev", ...listen], {
    cwd: fixture,
    env: ENV,
    stdio: "ignore",
  });
  const close = async () => {
    child.kill("SIGTERM");
    await rm(root, { recursive: true, force: true });
  };
  try {
    await waitForUrl(url, child);
  } catch (error) {
    await close();
    throw error;
  }
  return { url, close };
}

requireFixtureModules(FIXTURE_MODULES, "css:next:install");

for (const [mode, port] of [
  ["development", 4601],
  ["production", 4602],
]) {
  test(`next ${mode} keeps the declared layer order and lets unlayered modules win`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const server = await startNext({ mode, port });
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

test("next production drops a kebab-case class read as camelCase", async ({ page }) => {
  test.setTimeout(120_000);
  const server = await startNext({
    mode: "production",
    port: 4603,
    prepare: (fixture) =>
      edit(path.join(fixture, "app/styles/atoms.module.css"), (source) =>
        source.replace(".layerProbe", ".layer-probe"),
      ),
  });
  try {
    await page.goto(server.url);
    await expect(page.locator('[data-probe="layered"]')).not.toHaveAttribute("class", /./);
    await expect(page.locator('[data-probe="layered"]')).toHaveCSS("color", "rgb(0, 0, 255)");
  } finally {
    await server.close();
  }
});

test("tsc rejects an unknown CSS Module key only after css:generate", async () => {
  test.setTimeout(180_000);
  const { root, fixture } = await copyFixture();
  const typecheck = async () => {
    const typegen = await run(BIN("next"), ["typegen"], fixture);
    expect(typegen.code, typegen.output).toBe(0);
    return run(BIN("tsc"), ["--noEmit"], fixture);
  };
  try {
    await edit(path.join(fixture, "app/page.tsx"), (source) =>
      source.replace("className={local.probe}", "className={local.missingKey}"),
    );
    const stale = await typecheck();
    expect(stale.code, "next-env.d.ts accepts any key without declarations").toBe(0);

    const generate = await run(BIN("tcm"), ["--pattern", "app/**/*.module.css"], fixture);
    expect(generate.code, generate.output).toBe(0);
    const broken = await typecheck();
    expect(broken.code).not.toBe(0);
    expect(broken.output).toMatch(/Property 'missingKey' does not exist/);

    await edit(path.join(fixture, "app/page.tsx"), (source) =>
      source.replace("className={local.missingKey}", "className={local.probe}"),
    );
    const clean = await typecheck();
    expect(clean.code, clean.output).toBe(0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
