import type { APIRoute } from "astro";

import { loadPublicQuizzes } from "@/shared/lib/content";
import { type Quiz, renderQuizMarkdown } from "@/shared/lib/quiz";
import { resolveImageSrc, withBase } from "@/shared/lib/routing";

export function getStaticPaths() {
  return loadPublicQuizzes().quizzes.map((quiz) => ({
    params: { id: quiz.id },
    props: { quiz },
  }));
}

export const GET: APIRoute = ({ props, site }) => {
  const quiz = props.quiz as Quiz;
  const markdown = renderQuizMarkdown(quiz, {
    page: new URL(withBase(`quizzes/${quiz.id}/`), site).href,
    image: (src) => new URL(resolveImageSrc(quiz.id, src), site).href,
  });

  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
