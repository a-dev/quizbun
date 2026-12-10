import { describe, expect, test } from "vitest";

import { htmlToMarkdown } from "./astro-markdown-pages";

const pageUrl = new URL("https://quizbun.fyi/docs/");
const markdownPages = new Map([
  ["https://quizbun.fyi/docs/standard/", new URL("https://quizbun.fyi/docs/standard.md")],
]);
const lookup = (url: URL) => markdownPages.get(url.href);

function page(main: string, title = "Docs · Quizbun"): string {
  return `<!doctype html><html><head><title>${title}</title></head><body><header><h1>Site</h1></header><main id="content">${main}</main><footer>Footer</footer></body></html>`;
}

describe("htmlToMarkdown", () => {
  test("converts only <main>, with ATX headings and fenced code", () => {
    const markdown = htmlToMarkdown(
      page('<h1>How to</h1><p>Intro</p><pre><code class="language-json">{"a": 1}</code></pre>'),
      pageUrl,
      lookup,
    );

    expect(markdown).toBe('# How to\n\nIntro\n\n```json\n{"a": 1}\n```\n');
  });

  test("points links at Markdown versions when a page has one, and makes every URL absolute", () => {
    const markdown = htmlToMarkdown(
      page(
        '<h1>T</h1><a href="/docs/standard/">Standard</a> <a href="/docs/standard/#fields">Fields</a> <a href="/quizzes/?tags=web">web</a> <a href="/import/">Import</a> <img src="/a.png" alt="A">',
      ),
      pageUrl,
      lookup,
    );

    expect(markdown).toContain("[Standard](https://quizbun.fyi/docs/standard.md)");
    expect(markdown).toContain("[Fields](https://quizbun.fyi/docs/standard/#fields)");
    expect(markdown).toContain("[web](https://quizbun.fyi/quizzes/?tags=web)");
    expect(markdown).toContain("[Import](https://quizbun.fyi/import/)");
    expect(markdown).toContain("![A](https://quizbun.fyi/a.png)");
  });

  test("drops navigation, controls, hidden content, and marked control groups", () => {
    const markdown = htmlToMarkdown(
      page(
        '<nav><a href="/x/">Nav</a></nav><h1>T</h1><button>Copy</button><span aria-hidden="true">12 quizzes</span><div hidden>Later</div><div data-markdown-skip><span>Sorting:</span></div><svg><text>icon</text></svg><p>Body</p>',
      ),
      pageUrl,
      lookup,
    );

    expect(markdown).toBe("# T\n\nBody\n");
  });

  test("converts tables to GFM tables", () => {
    const markdown = htmlToMarkdown(
      page(
        "<h1>T</h1><table><thead><tr><th>Field</th><th>Required</th></tr></thead><tbody><tr><td><code>id</code></td><td>yes</td></tr></tbody></table>",
      ),
      pageUrl,
      lookup,
    );

    expect(markdown).toContain("| Field | Required |\n| --- | --- |\n| `id` | yes |");
  });

  test("uses the <title> as the heading when <main> has no <h1>", () => {
    const markdown = htmlToMarkdown(
      page("<h2>Featured</h2><p>Cards</p>", "Quizbun: explanation-first quizzes"),
      new URL("https://quizbun.fyi/"),
      lookup,
    );

    expect(markdown.startsWith("# Quizbun: explanation-first quizzes\n\n## Featured")).toBe(true);
  });

  test("fails loudly on a page without <main>", () => {
    expect(() => htmlToMarkdown("<html><body><p>x</p></body></html>", pageUrl, lookup)).toThrow(
      "No <main> element in https://quizbun.fyi/docs/",
    );
  });
});
