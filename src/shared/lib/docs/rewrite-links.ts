import { existsSync } from "node:fs";
import { posix } from "node:path";
import { resolve } from "node:path";

export const GITHUB_REPO_URL = "https://github.com/a-dev/quizbun";
export const SITE_URL = "https://quizbun.fyi/";
const LEGACY_SITE_URL = "https://a-dev.github.io/quizbun/";

export const DOC_SITE_PAGES: Readonly<Record<string, string>> = {
  "docs/contributing.md": "docs/contributing/",
  "docs/examples/README.md": "docs/examples/",
  "docs/quiz-generation-page.md": "docs/prompt/",
  "docs/standard.md": "docs/standard/",
};

const DOC_EXAMPLE_JSON_PATTERN = /^docs\/examples\/[a-z0-9-]+\.json$/;

const SCHEMA_ARTIFACT_REPO_PATH = "public/schema/quiz.v1.json";

export interface DocLinkContext {
  sourceRepoPath: string;
  base: string;
  fileExists?: (repoPath: string) => boolean;
}

export function resolveDocLink(target: string, context: DocLinkContext): string {
  const trimmedTarget = target.trim();

  if (trimmedTarget.startsWith("#") || trimmedTarget.startsWith("mailto:")) {
    return trimmedTarget;
  }

  if (trimmedTarget.startsWith(SITE_URL)) {
    return joinBase(context.base, trimmedTarget.slice(SITE_URL.length));
  }

  if (trimmedTarget.startsWith(LEGACY_SITE_URL)) {
    return joinBase(context.base, trimmedTarget.slice(LEGACY_SITE_URL.length));
  }

  if (/^https?:\/\//i.test(trimmedTarget)) {
    return trimmedTarget;
  }

  const [path, fragment] = splitFragment(trimmedTarget);
  const repoPath = resolveRepoPath(path, context);

  const sitePage = DOC_SITE_PAGES[repoPath];
  if (sitePage !== undefined) {
    return joinBase(context.base, sitePage) + fragment;
  }

  if (repoPath === SCHEMA_ARTIFACT_REPO_PATH) {
    return joinBase(context.base, "schema/quiz.v1.json");
  }

  if (DOC_EXAMPLE_JSON_PATTERN.test(repoPath)) {
    return joinBase(context.base, repoPath);
  }

  const fileExists = context.fileExists ?? defaultFileExists;
  if (fileExists(repoPath)) {
    return `${GITHUB_REPO_URL}/blob/main/${repoPath}${fragment}`;
  }

  throw new Error(
    `Docs link in ${context.sourceRepoPath} resolves to neither a site page nor a repo file: "${trimmedTarget}" (resolved to "${repoPath}").`,
  );
}

function resolveRepoPath(relativeTarget: string, context: DocLinkContext): string {
  const sourceDir = posix.dirname(context.sourceRepoPath);
  const repoPath = posix.normalize(posix.join(sourceDir, relativeTarget));

  if (repoPath.startsWith("..")) {
    throw new Error(
      `Docs link in ${context.sourceRepoPath} escapes the repository root: "${relativeTarget}".`,
    );
  }

  return repoPath;
}

function splitFragment(target: string): [path: string, fragment: string] {
  const fragmentIndex = target.indexOf("#");

  if (fragmentIndex === -1) {
    return [target, ""];
  }

  return [target.slice(0, fragmentIndex), target.slice(fragmentIndex)];
}

function joinBase(base: string, path: string): string {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;

  return `${normalizedBase}${path.replace(/^\//, "")}`;
}

function defaultFileExists(repoPath: string): boolean {
  return existsSync(resolve(process.cwd(), repoPath));
}
