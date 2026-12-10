import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { gfm } from "@joplin/turndown-plugin-gfm";
import type { AstroIntegration } from "astro";
import render from "dom-serializer";
import type { Element } from "domhandler";
import { DomUtils, parseDocument } from "htmlparser2";
import TurndownService from "turndown";

import { DOCS_PAGES } from "./src/shared/lib/docs/docs-pages.ts";
import { markdownPathFor } from "./src/shared/lib/routing/markdown-path.ts";

const MARKDOWN_ALTERNATE_PATTERN = /<link rel="alternate" type="text\/markdown" href="([^"]+)"/;

const STRIPPED_TAGS = new Set([
  "button",
  "dialog",
  "form",
  "input",
  "nav",
  "noscript",
  "script",
  "select",
  "style",
  "svg",
  "template",
  "textarea",
]);

const turndown = new TurndownService({
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  headingStyle: "atx",
});
turndown.use(gfm);

/** Resolves an absolute same-site page URL to its Markdown URL, if the page has one. */
export type MarkdownUrlLookup = (pageUrl: URL) => URL | undefined;

/**
 * Converts a built page's `<main>` to Markdown. Interactive controls and
 * navigation drop out, links and images become absolute, and links to pages
 * that have a Markdown version point at it. A page whose `<h1>` sits outside
 * `<main>` gets its `<title>` as the heading.
 */
export function htmlToMarkdown(
  html: string,
  pageUrl: URL,
  markdownUrlFor: MarkdownUrlLookup,
): string {
  const document = parseDocument(html);
  const main = DomUtils.findOne((element) => element.name === "main", document.children);

  if (main === null) {
    throw new Error(`No <main> element in ${pageUrl.href}`);
  }

  for (const element of DomUtils.findAll(isStripped, main.children)) {
    DomUtils.removeElement(element);
  }

  for (const element of DomUtils.findAll(isLinkOrImage, main.children)) {
    const attribute = element.name === "a" ? "href" : "src";
    const value = element.attribs[attribute];
    if (value === undefined) continue;

    const target = new URL(value, pageUrl);
    const isPlainPageLink = element.name === "a" && target.search === "" && target.hash === "";
    element.attribs[attribute] = ((isPlainPageLink && markdownUrlFor(target)) || target).href;
  }

  const markdown = turndown.turndown(render(main.children)).trim();
  if (/^# \S/m.test(markdown)) return `${markdown}\n`;

  const titleElement = DomUtils.findOne((element) => element.name === "title", document.children);
  const title = titleElement === null ? "" : DomUtils.textContent(titleElement).trim();
  if (title === "") {
    throw new Error(`${pageUrl.href} has neither an <h1> in <main> nor a <title>`);
  }

  return `# ${title}\n\n${markdown}\n`;
}

function isStripped(element: Element): boolean {
  return (
    STRIPPED_TAGS.has(element.name) ||
    element.attribs.hidden !== undefined ||
    element.attribs["data-markdown-skip"] !== undefined ||
    element.attribs["aria-hidden"] === "true"
  );
}

function isLinkOrImage(element: Element): boolean {
  return element.name === "a" || element.name === "img";
}

interface MarkdownPage {
  pageUrl: URL;
  markdownUrl: URL;
  html: string;
  /** Path of the Markdown file inside the build output directory. */
  markdownFile: string;
}

/**
 * Writes `{page}.md` for every built page that advertises a Markdown
 * alternate, unless a static endpoint already wrote that file (catalog
 * quizzes render from their JSON). Then writes `llms-full.txt` from the docs
 * pages and the quiz list. Fails the build if an advertised file ends up
 * missing or empty.
 */
export function markdownPages(): AstroIntegration {
  let site: URL | undefined;
  let base = "/";

  return {
    name: "markdown-pages",
    hooks: {
      "astro:config:done": ({ config }) => {
        site = config.site === undefined ? undefined : new URL(config.site);
        base = config.base.endsWith("/") ? config.base : `${config.base}/`;
      },
      "astro:build:done": async ({ dir, logger }) => {
        if (site === undefined) throw new Error("markdown-pages needs `site` in the Astro config");
        const siteUrl = site;
        const outDir = fileURLToPath(dir);
        const pages = new Map<string, MarkdownPage>();

        for (const file of await readdir(outDir, { recursive: true })) {
          if (!file.endsWith(".html")) continue;
          const html = await readFile(`${outDir}/${file}`, "utf8");
          const alternate = MARKDOWN_ALTERNATE_PATTERN.exec(html)?.[1];
          if (alternate === undefined) continue;

          const pageUrl = new URL(base + file.replace(/(^|\/)index\.html$/, "$1"), siteUrl);
          const markdownUrl = new URL(alternate, siteUrl);
          pages.set(pageUrl.href, {
            pageUrl,
            markdownUrl,
            html,
            markdownFile: `${outDir}/${markdownUrl.pathname.slice(base.length)}`,
          });
        }

        const markdownUrlFor: MarkdownUrlLookup = (url) => pages.get(url.href)?.markdownUrl;
        let converted = 0;

        for (const page of pages.values()) {
          if (await isFile(page.markdownFile)) continue;
          await writeFile(
            page.markdownFile,
            htmlToMarkdown(page.html, page.pageUrl, markdownUrlFor),
          );
          converted += 1;
        }

        for (const page of pages.values()) {
          if (!(await isFile(page.markdownFile)) || (await stat(page.markdownFile)).size === 0) {
            throw new Error(
              `${page.pageUrl.href} advertises ${page.markdownUrl.href}, which is empty or missing`,
            );
          }
        }

        await writeFile(`${outDir}/llms-full.txt`, await buildLlmsFull(outDir, base, siteUrl));
        logger.info(
          `${pages.size} Markdown pages (${converted} converted from HTML) and llms-full.txt`,
        );
      },
    },
  };
}

async function buildLlmsFull(outDir: string, base: string, site: URL): Promise<string> {
  const sections = await Promise.all(
    DOCS_PAGES.map(async (page) => {
      const markdown = await readFile(`${outDir}/${markdownPathFor(page.path)}`, "utf8");

      return `Source: ${new URL(base + page.path, site).href}\n\n${markdown.trim()}`;
    }),
  );
  const quizList = await readFile(`${outDir}/quizzes/llms.txt`, "utf8");
  const indexUrl = new URL(`${base}llms.txt`, site).href;

  return (
    [
      `# Quizbun docs and catalog\n\n> Every Quizbun docs page, then the list of public quizzes. The curated index is ${indexUrl}.`,
      ...sections,
      quizList.trim(),
    ].join("\n\n---\n\n") + "\n"
  );
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}
