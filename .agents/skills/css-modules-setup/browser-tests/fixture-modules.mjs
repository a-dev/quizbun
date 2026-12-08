import { existsSync } from "node:fs";

import { test } from "@playwright/test";

export function requireFixtureModules(modulesPath, installScript) {
  if (existsSync(modulesPath)) return;
  const message = `run npm run ${installScript} first`;
  if (process.env.CI) throw new Error(`${modulesPath} is missing in CI: ${message}`);
  test.skip(true, message);
}
