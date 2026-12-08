import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { renderDocMarkdown } from "./render-doc";

export interface LoadedDoc {
  source: string;
  html: string;
}

/**
 * Loads a repo Markdown file (e.g. `docs/standard.md`) and renders it for
 * the site. The repo file stays the single source of truth; an unresolvable
 * link inside it fails the build here.
 */
export function loadDoc(repoPath: string, base: string = import.meta.env.BASE_URL): LoadedDoc {
  const source = readFileSync(resolve(process.cwd(), repoPath), "utf8");

  return {
    source,
    html: renderDocMarkdown(source, { base, sourceRepoPath: repoPath }),
  };
}
