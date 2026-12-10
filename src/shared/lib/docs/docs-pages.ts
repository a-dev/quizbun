/**
 * The public docs pages in reading order, as base-relative page paths. The
 * docs sidebar, `llms.txt`, and `llms-full.txt` all read this list.
 *
 * Stays free of `import.meta.env` so the build integration can import it.
 */
export const DOCS_PAGES = [
  { label: "Overview", path: "docs/" },
  { label: "The Quiz Object Standard", path: "docs/standard/" },
  { label: "AI generation prompt", path: "docs/prompt/" },
  { label: "Example quizzes", path: "docs/examples/" },
  { label: "Install Quizbun", path: "docs/how-to-install-app/" },
  { label: "Claude plugin", path: "docs/claude-plugin/" },
  { label: "Codex plugin", path: "docs/codex-plugin/" },
  { label: "Contributing", path: "docs/contributing/" },
] as const;
