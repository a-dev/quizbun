/**
 * Maps a page path relative to the site base (`""`, `"quizzes/"`,
 * `"docs/standard/"`) to the base-relative path of its Markdown version
 * (`"index.md"`, `"quizzes.md"`, `"docs/standard.md"`).
 *
 * Stays free of `import.meta.env` so the build integration can import it.
 */
export function markdownPathFor(pagePath: string): string {
  const trimmed = pagePath.split("/").filter(Boolean).join("/");

  return `${trimmed === "" ? "index" : trimmed}.md`;
}
