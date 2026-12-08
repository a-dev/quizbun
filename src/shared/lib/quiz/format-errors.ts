import type { ZodError } from "zod";

import { REQUIRED_FIELD_MESSAGE } from "./schema";

type QuizValidationIssue = ZodError["issues"][number];

export function formatQuizValidationErrors(error: ZodError): string {
  const issueReports = error.issues.map(formatIssueReport);

  return [
    "Quiz JSON is invalid. Please revise it to satisfy the Quiz Object Standard.",
    "",
    ...issueReports,
  ].join("\n");
}

function formatIssueReport(issue: QuizValidationIssue, index: number) {
  const { path, problem, fix } = explainIssue(issue);

  return [`${index + 1}. Path: \`${path}\``, `   Problem: ${problem}`, `   Fix: ${fix}`].join("\n");
}

interface IssueRule {
  matches: (issue: QuizValidationIssue) => boolean;
  fix: string | ((issue: QuizValidationIssue) => string);
  path?: (issue: QuizValidationIssue) => string;
  problem?: (issue: QuizValidationIssue) => string;
}

function explainIssue(issue: QuizValidationIssue) {
  const rule = ISSUE_RULES.find((candidate) => candidate.matches(issue)) ?? FALLBACK_RULE;

  return {
    path: rule.path?.(issue) ?? formatPath(issue.path),
    problem: rule.problem?.(issue) ?? issue.message,
    fix: typeof rule.fix === "string" ? rule.fix : rule.fix(issue),
  };
}

function mediaRule(
  matchesPath: (path: QuizValidationIssue["path"]) => boolean,
  fix: string,
): IssueRule {
  return { matches: (issue) => !isMissingField(issue) && matchesPath(issue.path), fix };
}

const FALLBACK_RULE: IssueRule = {
  matches: () => true,
  fix: "Change this value to match the Standard at the reported path.",
};

const ISSUE_RULES: readonly IssueRule[] = [
  {
    matches: (issue) => issue.code === "unrecognized_keys",
    path: (issue) => {
      const keys = issue.code === "unrecognized_keys" ? issue.keys : [];

      return keys.length === 1
        ? formatPath([...issue.path, keys[0] ?? ""])
        : formatPath(issue.path);
    },
    problem: (issue) => {
      const keys = issue.code === "unrecognized_keys" ? issue.keys : [];

      const fieldList = keys.map((key) => `\`${key}\``).join(", ");

      return `Unknown field${keys.length === 1 ? "" : "s"} ${fieldList}.`;
    },
    fix: "Remove unknown fields; the Standard is strict at every level.",
  },
  {
    matches: (issue) => isPath(issue.path, ["schemaVersion"]),
    fix: 'Use `"schemaVersion": 1`. Version strings such as `"1.0"` are invalid.',
  },
  mediaRule(
    (path) => isPathEnding(path, ["src"]),
    "Use a bare asset filename such as `cache-tiers.svg`, or an `https://` URL. `http://`, protocol-relative, and `data:` sources are not accepted.",
  ),
  mediaRule(
    (path) => isPathEnding(path, ["placement"]),
    "Use `question` or `explanation`, or omit `placement` entirely — an absent `placement` already means `question`.",
  ),
  mediaRule(
    (path) => isPathEnding(path, ["width"]) || isPathEnding(path, ["height"]),
    "Set both to the image file's own pixel size, or omit both. Never estimate them: an absent pair is valid, a wrong one is not. In the Quizbun repository, `bun run quiz:sizes:generate` writes them for you.",
  ),
  mediaRule(
    (path) => isPathEnding(path, ["provider"]),
    "`youtube` is the only video provider in version 1.",
  ),
  mediaRule(
    isVideoIdPath,
    "Take the 11 characters after `v=` or `youtu.be/` in the video URL and use those alone.",
  ),
  mediaRule(
    (path) => isPathEnding(path, ["start"]),
    "Use a whole number of seconds, such as `90` for one minute thirty.",
  ),
  {
    matches: (issue) =>
      !isMissingField(issue) &&
      issue.code === "too_small" &&
      (isPathEnding(issue.path, ["images"]) || isPathEnding(issue.path, ["videos"])),
    fix: "Both media fields are optional; omit the field instead of leaving it empty.",
  },
  {
    matches: (issue) =>
      issue.code === "invalid_union" && "options" in issue && issue.options !== undefined,
    fix: (issue) => {
      const options = "options" in issue && Array.isArray(issue.options) ? issue.options : [];

      const optionList = options.map((option) => `\`${String(option)}\``).join(", ");

      return `Use one of: ${optionList}.`;
    },
  },
  {
    matches: (issue) => isPathEnding(issue.path, ["validation"]),
    fix: 'Add a `validation` object with `mode: "text"` or `mode: "numeric"` and at least one accepted answer.',
  },
  {
    matches: isMissingField,
    problem: () => "Required field is missing.",
    fix: "Add this required field using the shape defined by the Standard.",
  },
  {
    matches: (issue) => issue.code === "invalid_format" && isIdLikePath(issue.path),
    fix: "Use lowercase latin letters, digits, and single hyphens; do not use spaces, underscores, or leading/trailing hyphens.",
  },
  {
    matches: (issue) => issue.code === "too_small" && "origin" in issue && issue.origin === "array",
    fix: "Add the required item or remove the incomplete object.",
  },
  {
    matches: (issue) => issue.code === "custom" && isPathEnding(issue.path, ["options"]),
    fix: "Set the required correct Options: exactly one for `single-choice`, at least one for `multiple-choice`.",
  },
  {
    matches: (issue) => issue.code === "custom" && isPathEnding(issue.path, ["id"]),
    fix: "Give each Question a unique `id` within this Quiz.",
  },
];

function isMissingField(issue: QuizValidationIssue) {
  return issue.message === REQUIRED_FIELD_MESSAGE;
}

function formatPath(path: QuizValidationIssue["path"]) {
  if (path.length === 0) {
    return "root";
  }

  return path.reduce<string>((formattedPath, segment) => {
    if (typeof segment === "number") {
      return `${formattedPath}[${segment}]`;
    }

    const key = String(segment);

    return formattedPath.length === 0 ? key : `${formattedPath}.${key}`;
  }, "");
}

function isPath(path: QuizValidationIssue["path"], expectedPath: Array<string | number>) {
  return (
    path.length === expectedPath.length &&
    path.every((segment, index) => segment === expectedPath[index])
  );
}

function isPathEnding(path: QuizValidationIssue["path"], ending: Array<string | number>) {
  if (path.length < ending.length) {
    return false;
  }

  return ending.every((segment, index) => path[path.length - ending.length + index] === segment);
}

function isIdLikePath(path: QuizValidationIssue["path"]) {
  const lastSegment = path.at(-1);
  const parentSegment = path.at(-2);

  return lastSegment === "id" || parentSegment === "tags";
}

function isVideoIdPath(path: QuizValidationIssue["path"]) {
  return path.at(-1) === "id" && path.at(-3) === "videos";
}
