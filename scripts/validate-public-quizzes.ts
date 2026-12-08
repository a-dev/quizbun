import { resolve } from "node:path";

import { loadPublicQuizzes, PUBLIC_QUIZZES_DIR } from "../src/shared/lib/content";

import { checkCatalogQuizzes, formatCatalogProfileSummary } from "./catalog-profile-validation";
import { toPathLabel } from "./quiz-validation";

const CONTRIBUTOR_GUIDE_HINT =
  "\nHow to fix this (and how to paste the report back into an AI chat):\n" +
  "https://quizbun.fyi/docs/contributing/#the-error-message-round-trip";

const contentDir = process.argv[2] ?? PUBLIC_QUIZZES_DIR;

try {
  const catalog = loadPublicQuizzes(contentDir);
  const report = checkCatalogQuizzes(catalog.quizzes, resolve(process.cwd(), contentDir));
  const summary = formatCatalogProfileSummary(
    report,
    toPathLabel(resolve(process.cwd(), contentDir)),
  );

  for (const quizReport of report.reports) {
    console.error(`${quizReport}\n`);
  }

  if (report.errorCount > 0) {
    console.error(`${summary}${CONTRIBUTOR_GUIDE_HINT}`);
    process.exitCode = 1;
  } else {
    console.log(summary);
  }
} catch (error) {
  console.error(
    `${error instanceof Error ? error.message : String(error)}${CONTRIBUTOR_GUIDE_HINT}`,
  );
  process.exitCode = 1;
}
