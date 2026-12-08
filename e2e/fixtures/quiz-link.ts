import type { Quiz } from "../../src/shared/lib/quiz";
import { encodeQuizLink, QUIZ_LINK_PARAM } from "../../src/shared/lib/quiz-link";

export async function quizLinkPath(quiz: Quiz): Promise<string> {
  return `/import/#${QUIZ_LINK_PARAM}=${await encodeQuizLink(JSON.stringify(quiz))}`;
}

/**
 * Sets the Import textarea without `locator.fill`, which hangs for minutes on
 * large text even in a bare textarea. Goes through the native setter so React's
 * controlled input sees the change.
 */
