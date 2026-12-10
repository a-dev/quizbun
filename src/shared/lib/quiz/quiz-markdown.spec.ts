import { describe, expect, test } from "vitest";

import { renderQuizMarkdown } from "./quiz-markdown";
import { quizSchema } from "./schema";

const urls = {
  page: "https://quizbun.fyi/quizzes/sample/",
  image: (src: string) => `https://quizbun.fyi/quiz-assets/sample/${src}`,
};

const quiz = quizSchema.parse({
  schemaVersion: 1,
  id: "sample",
  title: "Sample *quiz*",
  description: "Covers every Question type.",
  tags: ["web", "http"],
  questions: [
    {
      id: "pick-one",
      type: "single-choice",
      title: "Which status means **Not Found**?",
      options: [
        { text: "`200`", isCorrect: false },
        { text: "`404`", isCorrect: true },
      ],
      explanation: "404 is Not Found.",
      references: "- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)",
      images: [
        { src: "status.svg", alt: "Status codes", placement: "explanation", caption: "Codes" },
      ],
    },
    {
      id: "pick-many",
      type: "multiple-choice",
      title: "Which methods are safe?",
      options: [
        { text: "GET", isCorrect: true },
        { text: "HEAD", isCorrect: true },
        { text: "POST", isCorrect: false },
      ],
      explanation: "GET and HEAD are safe.",
    },
    {
      id: "type-text",
      type: "input",
      title: "Name the header that varies a cached response.",
      validation: { mode: "text", acceptedAnswers: ["Vary"], caseSensitive: true },
      explanation: "`Vary` lists the request headers.",
    },
    {
      id: "type-number",
      type: "input",
      title: "How many seconds in a minute?",
      validation: { mode: "numeric", acceptedAnswers: [60], tolerance: 0.5 },
      explanation: "Sixty.",
    },
  ],
});

describe("renderQuizMarkdown", () => {
  const markdown = renderQuizMarkdown(quiz, urls);

  test("opens with the title as the only H1, the facts, and the HTML page link", () => {
    expect(markdown.startsWith("# Sample *quiz*\n\nCovers every Question type.\n\n")).toBe(true);
    expect(markdown.match(/^# /gm)).toHaveLength(1);
    expect(markdown).toContain("4 questions · Tags: web, http");
    expect(markdown).toContain("Take the quiz interactively: https://quizbun.fyi/quizzes/sample/");
  });

  test("marks correct options as checked task items", () => {
    expect(markdown).toContain("- [ ] `200`\n- [x] `404`");
    expect(markdown).toContain("- [x] GET\n- [x] HEAD\n- [ ] POST");
  });

  test("lists accepted answers with their matching rules", () => {
    expect(markdown).toContain("Accepted answers (case-sensitive):\n\n- Vary");
    expect(markdown).toContain("Accepted answers (tolerance ±0.5):\n\n- 60");
  });

  test("puts the explanation, its images, and references under each question", () => {
    const first = markdown.slice(markdown.indexOf("## 1. "), markdown.indexOf("## 2. "));

    expect(first).toContain("### Explanation\n\n404 is Not Found.");
    expect(first).toContain(
      "![Status codes](https://quizbun.fyi/quiz-assets/sample/status.svg)\n\nCodes",
    );
    expect(first).toContain(
      "### References\n\n- [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)",
    );
    expect(first.indexOf("### Explanation")).toBeLessThan(first.indexOf("![Status codes]"));
  });

  test("numbers questions in JSON order", () => {
    expect(markdown.match(/^## \d+\. .+$/gm)).toEqual([
      "## 1. Which status means **Not Found**?",
      "## 2. Which methods are safe?",
      "## 3. Name the header that varies a cached response.",
      "## 4. How many seconds in a minute?",
    ]);
  });
});
