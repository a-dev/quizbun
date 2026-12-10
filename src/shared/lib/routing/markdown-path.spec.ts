import { describe, expect, test } from "vitest";

import { markdownPathFor } from "./markdown-path";

describe("markdownPathFor", () => {
  test.each([
    ["", "index.md"],
    ["/", "index.md"],
    ["quizzes/", "quizzes.md"],
    ["/quizzes/page/2/", "quizzes/page/2.md"],
    ["docs/standard/", "docs/standard.md"],
    ["quizzes/caching-at-every-layer/", "quizzes/caching-at-every-layer.md"],
  ])("maps %j to %j", (pagePath, markdownPath) => {
    expect(markdownPathFor(pagePath)).toBe(markdownPath);
  });
});
