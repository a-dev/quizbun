import type { APIRoute } from "astro";

import { loadPublicQuizzes } from "@/shared/lib/content";
import { renderMarkdownFieldText } from "@/shared/lib/render";
import { markdownPathFor, withBase } from "@/shared/lib/routing";

export const GET: APIRoute = ({ site }) => {
  const { summaries } = loadPublicQuizzes();
  const lines = summaries.map((summary) => {
    const url = new URL(withBase(markdownPathFor(`quizzes/${summary.id}/`)), site).href;
    const title = renderMarkdownFieldText("quizTitle", summary.title);
    const description =
      summary.description === undefined
        ? ""
        : ` ${renderMarkdownFieldText("quizDescription", summary.description)}`;

    return `- [${title}](${url}):${description} (${summary.questionCount} questions; tags: ${summary.tags.join(", ")})`;
  });

  const body = [
    "# Quizbun catalog",
    "",
    `> All ${summaries.length} public Quizbun quizzes, newest first. Each link opens one quiz as Markdown, with every question, the correct answers, and the explanation for each.`,
    "",
    ...lines,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
