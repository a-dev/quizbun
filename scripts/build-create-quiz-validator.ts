import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { BunPlugin } from "bun";

export async function buildCreateQuizValidator(options: { header: string }): Promise<string> {
  const workspaceRoot = process.cwd();
  const temporaryDirectory = mkdtempSync(join(tmpdir(), "create-quiz-validator-"));

  try {
    const build = await Bun.build({
      entrypoints: [resolve(workspaceRoot, "scripts/create-quiz-validator-cli.ts")],
      format: "esm",
      minify: false,
      naming: "validate-quiz.mjs",
      outdir: temporaryDirectory,
      plugins: [stubSyntaxHighlighterPlugin],
      sourcemap: "none",
      target: "node",
    });

    if (!build.success) {
      const messages = build.logs.map((log) => log.message).join("\n");
      throw new Error(`Could not build the standalone validator:\n${messages}`);
    }

    return [
      options.header,
      readFileSync(resolve(temporaryDirectory, "validate-quiz.mjs"), "utf8"),
    ].join("\n");
  } finally {
    rmSync(temporaryDirectory, { force: true, recursive: true });
  }
}

const stubSyntaxHighlighterPlugin: BunPlugin = {
  name: "stub-prismjs",
  setup(build) {
    build.onResolve({ filter: /^prismjs(\/.*)?$/ }, (args) => ({
      path: args.path,
      namespace: "stub-prismjs",
    }));

    build.onLoad({ filter: /.*/, namespace: "stub-prismjs" }, () => ({
      contents: "export default { highlight: (code) => code, languages: {} };",
      loader: "js",
    }));
  },
};
