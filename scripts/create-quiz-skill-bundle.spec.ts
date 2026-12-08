import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const bundlePath = resolve("skills/create-quiz/scripts/validate-quiz.mjs");
const fixturePath = resolve("docs/examples/public-quiz-single-choice.json");

describe("create-quiz skill bundle", () => {
  test("validates a Quiz whose Explanation is a fenced code block", () => {
    const quiz = readFixture();
    quiz.questions[0].explanation = "```ts\nconst answer: number = 1;\n```";

    expect(runBundle(["--stdin"], JSON.stringify(quiz))).toContain("Validated 1 Quiz");
  });
});

interface MutableFixture {
  id: string;
  questions: Array<{ explanation: string }>;
}

function readFixture(): MutableFixture {
  return JSON.parse(readFileSync(fixturePath, "utf8")) as MutableFixture;
}

function runBundle(args: string[], input?: string): string {
  return execFileSync("node", [bundlePath, ...args], {
    encoding: "utf8",
    // Capture stderr instead of inheriting it: a failing run is an assertion
    // here, not test-log noise. execFileSync appends it to the thrown error.
    stdio: ["pipe", "pipe", "pipe"],
    ...(input !== undefined && { input }),
  });
}
