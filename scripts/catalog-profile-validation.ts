import { resolve } from "node:path";

import { checkCatalogProfile, formatProfileIssues } from "../src/shared/lib/content";
import type { Quiz } from "../src/shared/lib/quiz";

import { toPathLabel } from "./quiz-validation";

export interface CatalogProfileReport {
  errorCount: number;
  quizCount: number;
  reports: string[];
  warningCount: number;
}

export function checkCatalogQuizzes(quizzes: Quiz[], directoryPath: string): CatalogProfileReport {
  const reports: string[] = [];
  let errorCount = 0;
  let warningCount = 0;

  for (const quiz of quizzes) {
    const issues = checkCatalogProfile(quiz);

    if (issues.length === 0) continue;

    reports.push(
      formatProfileIssues(toPathLabel(resolve(directoryPath, `${quiz.id}.json`)), issues),
    );

    for (const issue of issues) {
      if (issue.severity === "error") {
        errorCount += 1;
      } else {
        warningCount += 1;
      }
    }
  }

  return { errorCount, quizCount: quizzes.length, reports, warningCount };
}

export function formatCatalogProfileSummary(
  report: CatalogProfileReport,
  targetLabel: string,
): string {
  return report.errorCount > 0
    ? `Public catalog profile check failed: ${report.errorCount} error(s), ${report.warningCount} warning(s) across ${report.quizCount} Quiz file(s) in ${targetLabel}.`
    : `Validated ${report.quizCount} public Quiz file(s) from ${targetLabel} against the Public catalog profile (${report.warningCount} warning(s)).`;
}
