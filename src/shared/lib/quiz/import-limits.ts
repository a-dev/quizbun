export const MAX_IMPORT_QUESTIONS = 200;
export const MAX_IMPORT_BYTES = 1_048_576;

const LIMIT_PREAMBLE = "This is a Quizbun limit, not a Standard error.";

export function formatImportSizeReport(actualBytes?: number): string {
  const size = actualBytes === undefined ? "over 1 MB" : formatMegabytes(actualBytes);

  return formatLimitReport({
    path: "root",
    problem: `the Quiz JSON is ${size}; Quizbun imports up to ${formatMegabytes(MAX_IMPORT_BYTES)}`,
    fix: "split the Quiz into smaller Quizzes or shorten long Explanations.",
  });
}

export function formatImportQuestionCountReport(count: number): string {
  return formatLimitReport({
    path: "questions",
    problem: `${count} Questions; Quizbun imports up to ${MAX_IMPORT_QUESTIONS}`,
    fix: "split the Quiz into two or more Quizzes, for example by subtopic.",
  });
}

export function checkImportSize(text: string): string | undefined {
  if (text.length > MAX_IMPORT_BYTES) return formatImportSizeReport(utf8ByteLength(text));
  if (text.length * 3 <= MAX_IMPORT_BYTES) return undefined;

  const bytes = utf8ByteLength(text);

  return bytes > MAX_IMPORT_BYTES ? formatImportSizeReport(bytes) : undefined;
}

export function checkImportQuestionCount(quiz: unknown): string | undefined {
  if (typeof quiz !== "object" || quiz === null || !("questions" in quiz)) return undefined;

  const { questions } = quiz;

  if (!Array.isArray(questions) || questions.length <= MAX_IMPORT_QUESTIONS) return undefined;

  return formatImportQuestionCountReport(questions.length);
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

function formatLimitReport(report: { path: string; problem: string; fix: string }): string {
  return [
    LIMIT_PREAMBLE,
    "",
    `1. Path: \`${report.path}\``,
    `   Problem: ${report.problem}`,
    `   Fix: ${report.fix}`,
  ].join("\n");
}

function formatMegabytes(bytes: number): string {
  const megabytes = bytes / 1_048_576;

  return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`;
}
