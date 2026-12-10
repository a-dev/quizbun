import { type APIRequestContext, expect, test } from "@playwright/test";

const SITE = "https://quizbun.fyi";

/** Indexed pages whose content is only a form, so they ship no Markdown version. */
const PAGES_WITHOUT_MARKDOWN = new Set(["/import/"]);

function localPath(absoluteUrl: string): string {
  return absoluteUrl.slice(SITE.length);
}

async function fetchText(request: APIRequestContext, path: string): Promise<string> {
  const response = await request.get(path);
  expect(response.status(), path).toBe(200);
  const body = await response.text();
  expect(body.trim(), `${path} is empty`).not.toBe("");

  return body;
}

test("robots.txt carries Content-Signal inside the wildcard group", async ({ request }) => {
  const robots = await fetchText(request, "/robots.txt");

  expect(robots).toMatch(/^User-agent: \*\nAllow: \/\nContent-Signal: search=yes, ai-input=yes\n/);
  expect(robots).not.toContain("ai-train");
});

test("every sitemap page advertises a Markdown version that serves absolute links", async ({
  request,
}) => {
  const sitemap = await fetchText(request, "/sitemap-0.xml");
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => localPath(match[1]));
  expect(pages.length).toBeGreaterThan(20);

  for (const page of pages.filter((path) => !PAGES_WITHOUT_MARKDOWN.has(path))) {
    const html = await fetchText(request, page);
    const alternate = /<link rel="alternate" type="text\/markdown" href="([^"]+)"/.exec(html)?.[1];
    expect(alternate, `${page} advertises no Markdown`).toBeDefined();

    const markdown = await fetchText(request, alternate!);
    expect(markdown, alternate).toMatch(/^# \S/m);
    const prose = markdown.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    expect(prose, `${alternate} has a relative link`).not.toMatch(/\]\((?!https?:|mailto:)/);
  }
});

test("llms.txt lists absolute URLs that all resolve", async ({ request }) => {
  const llms = await fetchText(request, "/llms.txt");
  expect(llms.startsWith("# Quizbun\n")).toBe(true);

  const links = [...llms.matchAll(/\]\((https:\/\/quizbun\.fyi\/[^)]+)\)/g)].map((m) => m[1]);
  expect(links).toContain(`${SITE}/quizzes/llms.txt`);
  expect(links).toContain(`${SITE}/llms-full.txt`);

  for (const link of links) {
    await fetchText(request, localPath(link));
  }
});

test("the quiz list links every quiz's Markdown, and llms-full.txt includes docs and the list", async ({
  request,
}) => {
  const list = await fetchText(request, "/quizzes/llms.txt");
  const quizLinks = [...list.matchAll(/\]\((https:\/\/quizbun\.fyi\/quizzes\/[a-z0-9-]+\.md)\)/g)];
  expect(quizLinks.length).toBeGreaterThan(10);

  const quiz = await fetchText(request, localPath(quizLinks[0][1]));
  expect(quiz).toContain("### Explanation");
  expect(quiz).toMatch(/^- \[x\] /m);

  const full = await fetchText(request, "/llms-full.txt");
  expect(full).toContain("Source: https://quizbun.fyi/docs/standard/");
  expect(full).toContain("# Quizbun catalog");
});

test("Home and Catalog each have one h1", async ({ page }) => {
  for (const path of ["/", "/quizzes/"]) {
    await page.goto(path);
    await expect(page.locator("h1"), path).toHaveCount(1);
  }
});
