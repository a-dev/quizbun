import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { requireFixtureModules } from "./fixture-modules.mjs";

const SKILL_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIXTURE_ROOT = path.join(SKILL_ROOT, "fixtures", "nuxt");
const FIXTURE_MODULES = path.join(FIXTURE_ROOT, "node_modules");
const BIN = (name) => path.join(FIXTURE_MODULES, ".bin", name);
const ENV = { ...process.env, NUXT_TELEMETRY_DISABLED: "1" };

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
    if (child.exitCode !== null) throw new Error(`nuxt exited with ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`nuxt did not serve ${url}`);
}

async function copyFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "css-modules-nuxt-"));
  const fixture = path.join(root, "fixture");
  await cp(FIXTURE_ROOT, fixture, {
    recursive: true,
    filter: (source) =>
      !/[/\\](node_modules|\.nuxt|\.output)$/.test(source) && !/\.module\.css\.d\.ts/.test(source),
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

async function startNuxt({ mode, port, importGlobalInComponent = false }) {
  const url = `http://127.0.0.1:${port}/`;
  await assertPortFree(url);
  const { root, fixture } = await copyFixture();
  if (importGlobalInComponent) {
    await edit(path.join(fixture, "nuxt.config.ts"), (source) =>
      source.replace('css: ["~/assets/styles/global.css"],', "css: [],"),
    );
    await edit(path.join(fixture, "app/app.vue"), (source) =>
      source.replace(
        'import local from "./unlayered-probe.module.css";',
        '$&\nimport "#styles/global.css";',
      ),
    );
  }
  let child;
  if (mode === "production") {
    const build = await run(BIN("nuxt"), ["build"], fixture);
    if (build.code !== 0) throw new Error(`nuxt build failed:\n${build.output}`);
    child = spawn(process.execPath, [".output/server/index.mjs"], {
      cwd: fixture,
      env: { ...ENV, HOST: "127.0.0.1", PORT: String(port) },
      stdio: "ignore",
    });
  } else {
    child = spawn(BIN("nuxt"), ["dev", "--host", "127.0.0.1", "--port", String(port)], {
      cwd: fixture,
      env: ENV,
      stdio: "ignore",
    });
  }
  await waitForUrl(url, child);
  return {
    url,
    async close() {
      child.kill("SIGTERM");
      await rm(root, { recursive: true, force: true });
    },
  };
}

requireFixtureModules(FIXTURE_MODULES, "css:nuxt:install");

for (const [mode, port] of [
  ["development", 4501],
  ["production", 4502],
]) {
  test(`nuxt ${mode} SSR keeps the declared layer order and lets unlayered modules win`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const server = await startNuxt({ mode, port });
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

test("nuxt production lets base beat atoms when a component imports the global stylesheet", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const server = await startNuxt({ mode: "production", port: 4503, importGlobalInComponent: true });
  try {
    await page.goto(server.url);
    await expect(page.locator('[data-probe="layered"]')).toHaveCSS("color", "rgb(0, 0, 255)");
  } finally {
    await server.close();
  }
});

test("nuxt typecheck rejects an unknown CSS Module key only after css:generate", async () => {
  test.setTimeout(180_000);
  const { root, fixture } = await copyFixture();
  try {
    await edit(path.join(fixture, "app/app.vue"), (source) =>
      source.replace(':class="local.probe"', ':class="local.missingKey"'),
    );
    const stale = await run(BIN("nuxt"), ["typecheck"], fixture);
    expect(stale.code, "vite/client types accept any key without declarations").toBe(0);

    const generate = await run(
      BIN("vite-css-modules"),
      ["--config", "vite.config.css-types.ts"],
      fixture,
    );
    expect(generate.code, generate.output).toBe(0);
    const broken = await run(BIN("nuxt"), ["typecheck"], fixture);
    expect(broken.code).not.toBe(0);
    expect(broken.output).toMatch(/Property 'missingKey' does not exist/);

    await edit(path.join(fixture, "app/app.vue"), (source) =>
      source.replace(':class="local.missingKey"', ':class="local.probe"'),
    );
    const clean = await run(BIN("nuxt"), ["typecheck"], fixture);
    expect(clean.code, clean.output).toBe(0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
