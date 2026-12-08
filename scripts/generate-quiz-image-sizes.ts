import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

import { readImageDimensions } from "../src/shared/lib/content";
import {
  applyJsonEdits,
  arrayItems,
  createMemberInsertion,
  findMember,
  type JsonMember,
  type JsonNode,
  type JsonObjectNode,
  parseJsonSource,
  type SourceEdit,
} from "./json-source-edit";
import { parseQuizJson } from "../src/shared/lib/quiz";

import { collectJsonFiles, parseAndValidateQuiz, toPathLabel } from "./quiz-validation";

const CHECK_ONLY = process.argv.includes("--check");
const DEFAULT_CONTENT_DIR = "content/quizzes";
const targetPath = resolve(
  process.cwd(),
  process.argv.slice(2).find((argument) => !argument.startsWith("--")) ?? DEFAULT_CONTENT_DIR,
);

interface QuizFileResult {
  changes: string[];
  fileLabel: string;
  filePath: string;
  updatedSource: string | undefined;
}

try {
  const results = collectJsonFiles(targetPath).map(processQuizFile);
  const changedFiles = results.filter((result) => result.changes.length > 0);
  const changeCount = changedFiles.reduce((total, result) => total + result.changes.length, 0);

  if (CHECK_ONLY) {
    reportCheck(results.length, changedFiles, changeCount);
  } else {
    for (const result of changedFiles) {
      if (result.updatedSource !== undefined) {
        writeFileSync(result.filePath, result.updatedSource);
      }
    }

    console.log(
      changeCount === 0
        ? `Image dimensions are already current in ${results.length} Quiz file(s).`
        : `Wrote ${changeCount} Image dimension(s) across ${changedFiles.length} of ${results.length} Quiz file(s).`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}

function reportCheck(fileCount: number, changedFiles: QuizFileResult[], changeCount: number) {
  if (changeCount === 0) {
    console.log(`Image dimensions are current in ${fileCount} Quiz file(s).`);
    return;
  }

  console.error("Image dimensions are out of date:\n");

  for (const result of changedFiles) {
    console.error(`${result.fileLabel}:`);

    for (const change of result.changes) {
      console.error(`  ${change}`);
    }

    console.error("");
  }

  console.error(
    `${changeCount} Image(s) in ${changedFiles.length} file(s) need regenerating.\n` +
      "Run `bun run quiz:sizes:generate` and commit the result.",
  );
  process.exitCode = 1;
}

function processQuizFile(filePath: string): QuizFileResult {
  const fileLabel = toPathLabel(filePath);
  const source = readFileSync(filePath, "utf8");

  parseQuizJson(source, fileLabel);

  const assetDirectory = resolve(filePath, "..", basename(filePath, ".json"));
  const root = parseJsonSource(source);
  const changes: string[] = [];
  const edits: SourceEdit[] = [];

  for (const { imageNode, path } of listImageNodes(root)) {
    const srcValue = findMember(imageNode, "src")?.value;

    if (srcValue === undefined) continue;

    const src = JSON.parse(source.slice(srcValue.start, srcValue.end)) as string;

    if (src.startsWith("https://")) continue;

    const assetPath = resolve(assetDirectory, src);
    let dimensions;

    try {
      dimensions = readImageDimensions(assetPath);
    } catch (error) {
      throw new Error(
        [
          `Could not read Image dimensions for ${fileLabel}:`,
          `  Path: ${path}.src`,
          `  Image: ${toPathLabel(assetPath)}`,
          `  Problem: ${describeReadFailure(error)}`,
          "  Fix: repair or replace the file, or remove the Image reference.",
        ].join("\n"),
      );
    }

    const plan = planDimensionEdits(source, imageNode, dimensions);

    if (plan === undefined) continue;

    edits.push(...plan.edits);
    changes.push(`${path}: ${plan.summary}`);
  }

  const updatedSource = edits.length === 0 ? undefined : applyJsonEdits(source, edits);

  parseAndValidateQuiz(updatedSource ?? source, fileLabel);

  return { changes, fileLabel, filePath, updatedSource };
}

function planDimensionEdits(
  source: string,
  imageNode: JsonObjectNode,
  dimensions: { height: number; width: number },
) {
  const existing = {
    height: findMember(imageNode, "height"),
    width: findMember(imageNode, "width"),
  };
  const recorded = {
    height: readNumber(source, existing.height),
    width: readNumber(source, existing.width),
  };

  if (recorded.width === dimensions.width && recorded.height === dimensions.height) {
    return undefined;
  }

  const edits: SourceEdit[] = [];
  const additions: Array<{ key: string; value: string }> = [];

  for (const field of ["width", "height"] as const) {
    const member = existing[field];

    if (member === undefined) {
      additions.push({ key: field, value: String(dimensions[field]) });
      continue;
    }

    if (recorded[field] !== dimensions[field]) {
      edits.push({
        end: member.value.end,
        start: member.value.start,
        text: String(dimensions[field]),
      });
    }
  }

  if (additions.length > 0) {
    const anchor = existing.height ?? existing.width ?? imageNode.members.at(-1);

    if (anchor === undefined) {
      throw new Error("Cannot add dimensions to an empty Image object.");
    }

    edits.push(createMemberInsertion(source, imageNode, anchor, additions));
  }

  const summary =
    recorded.width === undefined && recorded.height === undefined
      ? `add ${dimensions.width}×${dimensions.height}`
      : `${recorded.width ?? "—"}×${recorded.height ?? "—"} → ${dimensions.width}×${dimensions.height}`;

  return { edits, summary };
}

function describeReadFailure(error: unknown) {
  if (error instanceof Error && "code" in error && error.code === "ENOENT") {
    return "The file does not exist.";
  }

  return error instanceof Error ? error.message : String(error);
}

function readNumber(source: string, member: JsonMember | undefined) {
  if (member === undefined) return undefined;

  const value = Number(source.slice(member.value.start, member.value.end));

  return Number.isFinite(value) ? value : undefined;
}

function listImageNodes(root: JsonNode) {
  return arrayItems(findMember(root, "questions")?.value).flatMap((question, questionIndex) =>
    arrayItems(findMember(question, "images")?.value).flatMap((imageNode, imageIndex) =>
      imageNode.kind === "object"
        ? [{ imageNode, path: `questions[${questionIndex}].images[${imageIndex}]` }]
        : [],
    ),
  );
}
