import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, relative, resolve } from "node:path";

import {
  formatQuizValidationErrors,
  parseQuizJson,
  type Quiz,
  quizSchema,
} from "../src/shared/lib/quiz";

export interface LabelledQuiz {
  fileLabel: string;
  quiz: Quiz;
}

export function toPathLabel(filePath: string): string {
  return relative(process.cwd(), filePath) || basename(filePath);
}

export function collectJsonFiles(targetPath: string): string[] {
  if (!existsSync(targetPath)) {
    throw new Error(`Validation target does not exist: ${toPathLabel(targetPath)}.`);
  }

  const stats = statSync(targetPath);

  if (stats.isDirectory()) {
    return readdirSync(targetPath)
      .filter((entryName) => entryName.endsWith(".json"))
      .sort((left, right) => left.localeCompare(right, "en"))
      .map((entryName) => resolve(targetPath, entryName));
  }

  if (stats.isFile() && extname(targetPath) === ".json") {
    return [targetPath];
  }

  throw new Error(
    `Validation target must be a JSON file or directory. Received: ${toPathLabel(targetPath)}.`,
  );
}

export function parseAndValidateQuiz(rawText: string, sourceLabel: string): Quiz {
  const quizJson = parseQuizJson(rawText, sourceLabel);
  const result = quizSchema.safeParse(quizJson);

  if (!result.success) {
    throw new Error(
      [`Quiz validation failed in ${sourceLabel}:`, formatQuizValidationErrors(result.error)].join(
        "\n",
      ),
    );
  }

  return result.data;
}

export function readQuizFiles(filePaths: string[]): LabelledQuiz[] {
  return filePaths.map((filePath) => {
    const fileLabel = toPathLabel(filePath);

    return { fileLabel, quiz: parseAndValidateQuiz(readFileSync(filePath, "utf8"), fileLabel) };
  });
}
