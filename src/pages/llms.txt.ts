import type { APIRoute } from "astro";

import { DOCS_PAGES } from "@/shared/lib/docs";
import { markdownPathFor, withBase } from "@/shared/lib/routing";

export const GET: APIRoute = ({ site }) => {
  const absolute = (path: string) => new URL(withBase(path), site).href;
  const docsLinks = DOCS_PAGES.map(
    (page) => `- [${page.label}](${absolute(markdownPathFor(page.path))})`,
  );

  const body = [
    "# Quizbun",
    "",
    "> Quizbun is a free, open-source catalog of explanation-first quizzes for self-learners. Every answer comes with an explanation and its sources. Anyone can write a quiz in the Quiz Object Standard, a strict JSON format, and import it privately or publish it to the public catalog.",
    "",
    "Every page listed here is Markdown. Each quiz page includes all questions, the correct answers, and the explanations.",
    "",
    "## Docs",
    "",
    ...docsLinks,
    `- [JSON Schema for the Quiz Object Standard](${absolute("schema/quiz.v1.json")}): generated from the validator; unknown fields are errors`,
    "",
    "## Catalog",
    "",
    `- [All public quizzes](${absolute("quizzes/llms.txt")}): title, description, question count, and tags for every quiz`,
    `- [Catalog home](${absolute(markdownPathFor(""))}): featured and recently added quizzes`,
    "",
    "## Optional",
    "",
    `- [Full docs](${absolute("llms-full.txt")}): every docs page and the quiz list in one file`,
    `- [Source code](https://github.com/a-dev/quizbun)`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
