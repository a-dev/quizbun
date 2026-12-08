import { defineConfig, devices } from "@playwright/test";

const PORT = 4325;
const baseURL = `http://localhost:${PORT}`;
// Playwright clears `outputDir` before every run. A process-specific local
// directory prevents concurrent E2E commands from deleting one another's trace
// artifacts. CI uses one worker and retains its stable artifact location.
const outputDir =
  process.env.PLAYWRIGHT_OUTPUT_DIR ??
  (process.env.CI ? "./tmp/test-results" : `./tmp/test-results/${process.pid}`);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  outputDir,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Astro auto-backgrounds preview when it detects an AI agent. Tell it that
    // backgrounding is already handled so Playwright can own the foreground
    // server process and stop it after the suite.
    command: `bun run build && ASTRO_PREVIEW_BACKGROUND=1 bun run preview --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
