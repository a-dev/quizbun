import { defineConfig } from "vitest/config";

import { unitProject } from "./vitest.config.ts";

export default defineConfig({
  ...unitProject,
  test: {
    ...unitProject.test,
    // Stryker reports per-test coverage; a mutant killed in a worker must not be
    // attributed to another file's tests running in the same process.
    isolate: true,
  },
});
