import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { parseCliArguments, validateStandardInput, validateTarget } from "./create-quiz-validator";

const fixturePath = resolve("docs/examples/public-quiz-single-choice.json");
const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { force: true, recursive: true });
  }
});

describe("create-quiz standalone validation", () => {
  test("accepts a valid Quiz from standard input", async () => {
    const result = await validateStandardInput(readFileSync(fixturePath, "utf8"), {
      checkMedia: false,
    });

    expect(result.output).toContain("Validated 1 Quiz from standard input");
  });

  test("enforces cross-field Standard rules that JSON Schema cannot express", async () => {
    const quiz = readFixture();
    quiz.questions[0].options[0].isCorrect = true;

    await expect(
      validateStandardInput(JSON.stringify(quiz), { checkMedia: false }),
    ).rejects.toThrow(/questions\[0\]\.options[\s\S]*exactly one correct Option/);
  });

  test("keeps Markdown checks out of the Standard profile", async () => {
    const quiz = readFixture();
    quiz.description = "Use <b>raw HTML</b> here.";

    await expect(
      validateStandardInput(JSON.stringify(quiz), { checkMedia: false }),
    ).resolves.toMatchObject({ warnings: [] });
  });
});

describe("Quizbun Import limits", () => {
  function makeLargeQuiz(questionCount: number) {
    const quiz = readFixture();
    const [question] = quiz.questions;
    quiz.questions = Array.from({ length: questionCount }, (_, index) => ({
      ...question,
      id: `question-${index}`,
    }));
    return quiz;
  }

  test("keeps the Standard profile Renderer-neutral: 201 Questions still pass, silently", async () => {
    const result = await validateStandardInput(JSON.stringify(makeLargeQuiz(201)), {
      checkMedia: false,
    });

    expect(result.output).not.toMatch(/quizbun/i);
    expect(result.warnings).toEqual([]);
  });
});

describe("Standard profile targets", () => {
  test("names the offending file when one entry in a directory is invalid", async () => {
    const directory = makeTemporaryDirectory();
    writeFileSync(join(directory, "good.json"), readFileSync(fixturePath, "utf8"));
    writeFileSync(join(directory, "package.json"), JSON.stringify({ name: "not-a-quiz" }));

    await expect(
      validateTarget(directory, { checkMedia: false, profile: "standard" }),
    ).rejects.toThrow(/Quiz validation failed in .*package\.json/);
  });
});

describe("parseCliArguments", () => {
  test("defaults to the Standard profile with no network checks", () => {
    expect(parseCliArguments(["quiz.json"])).toEqual({
      checkMedia: false,
      help: false,
      profile: "standard",
      stdin: false,
      target: "quiz.json",
    });
  });

  test("accepts `--profile` as a separate argument and as `--profile=`", () => {
    expect(parseCliArguments(["--profile", "catalog", "content/quizzes"]).profile).toBe("catalog");
    expect(parseCliArguments(["--profile=catalog", "content/quizzes"]).profile).toBe("catalog");
  });

  test("rejects an unknown profile, including a missing `--profile` value", () => {
    expect(() => parseCliArguments(["--profile", "strict", "quiz.json"])).toThrow(/`standard`/);
    expect(() => parseCliArguments(["quiz.json", "--profile"])).toThrow(/`standard`/);
  });

  test("rejects an unknown option", () => {
    expect(() => parseCliArguments(["--strict", "quiz.json"])).toThrow(/Unknown option: --strict/);
  });

  test("rejects a second validation target", () => {
    expect(() => parseCliArguments(["one.json", "two.json"])).toThrow(/not both one.json and two/);
  });

  test("rejects `--stdin` combined with a target", () => {
    expect(() => parseCliArguments(["--stdin", "quiz.json"])).toThrow(/either `--stdin` or a file/);
  });

  test("rejects a run with no target at all", () => {
    expect(() => parseCliArguments([])).toThrow(/Provide a Quiz JSON file/);
  });

  test("rejects the Catalog profile on standard input", () => {
    expect(() => parseCliArguments(["--profile", "catalog", "--stdin"])).toThrow(
      /Catalog validation requires a directory/,
    );
  });
});

interface MutableFixture {
  description: string;
  id: string;
  questions: Array<{
    options: Array<{ isCorrect: boolean; text: string }>;
  }>;
}

function readFixture(): MutableFixture {
  return JSON.parse(readFileSync(fixturePath, "utf8")) as MutableFixture;
}

function makeTemporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "create-quiz-validator-"));
  temporaryDirectories.push(directory);
  return directory;
}
