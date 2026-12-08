import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";

import type { Quiz } from "@/shared/lib/quiz";
import { encodeQuizLink } from "@/shared/lib/quiz-link";

import { ImportQuizForm } from "./import-quiz-form";

function makeQuiz(id: string, questionCount = 1): Quiz {
  return {
    schemaVersion: 1,
    id,
    title: `Linked quiz ${id}`,
    tags: ["test"],
    questions: Array.from({ length: questionCount }, (_, index) => ({
      id: `question-${index}`,
      type: "single-choice" as const,
      title: `Question ${index}?`,
      explanation: "Because.",
      options: [
        { text: "Yes", isCorrect: true },
        { text: "No", isCorrect: false },
      ],
    })),
  };
}

async function linkTo(quiz: Quiz) {
  return `#qos=${await encodeQuizLink(JSON.stringify(quiz))}`;
}

const originalUrl = window.location.href;

beforeEach(() => window.history.replaceState(null, "", originalUrl.split("#")[0]));
afterEach(() => window.history.replaceState(null, "", originalUrl.split("#")[0]));

describe("ImportQuizForm Quiz link", () => {
  it("reports a damaged link and leaves the textarea empty", async () => {
    window.location.hash = "#qos=1.AAAAAAAAAAAAAAAA";

    const screen = await page.render(<ImportQuizForm />);

    await expect
      .poll(() => screen.getByRole("alert").element().textContent)
      .toMatch(/damaged or incomplete/);
    await expect.element(screen.getByRole("textbox")).toHaveValue("");
  });

  it("loads a second Quiz when the hash changes on the page", async () => {
    const screen = await page.render(<ImportQuizForm />);

    window.location.hash = await linkTo(makeQuiz("link-first"));
    await expect
      .element(screen.getByRole("article", { name: "Linked quiz link-first" }))
      .toBeVisible();

    window.location.hash = await linkTo(makeQuiz("link-second"));
    await expect
      .element(screen.getByRole("article", { name: "Linked quiz link-second" }))
      .toBeVisible();
  });
});
