import type { PublicQuizSummary } from "@/shared/lib/content";
import type { QuizSummary, Run, RunSource } from "@/shared/lib/storage";

type ContinueQuizSummary = Pick<PublicQuizSummary | QuizSummary, "id" | "title" | "questionCount">;

export interface ContinueRunDisplay {
  key: string;
  source: RunSource;
  title: string;
  hrefPath: string;
  answered: number;
  total: number;
}

interface ResolveContinueRunsInput {
  runs: readonly Run[];
  catalogSummaries: readonly PublicQuizSummary[];
  librarySummaries: readonly QuizSummary[];
  limit: number;
}

export function resolveContinueRuns({
  runs,
  catalogSummaries,
  librarySummaries,
  limit,
}: ResolveContinueRunsInput): ContinueRunDisplay[] {
  let catalogById: Map<string, ContinueQuizSummary> | undefined;
  let libraryById: Map<string, ContinueQuizSummary> | undefined;

  const displayRuns: ContinueRunDisplay[] = [];

  for (const run of runs) {
    let summary: ContinueQuizSummary | undefined;
    if (run.source === "catalog") {
      catalogById ??= mapSummariesById(catalogSummaries);
      summary = catalogById.get(run.quizId);
    } else {
      libraryById ??= mapSummariesById(librarySummaries);
      summary = libraryById.get(run.quizId);
    }

    if (summary === undefined) continue;

    displayRuns.push({
      key: run.key,
      source: run.source,
      title: summary.title,
      hrefPath: runHrefPath(run.source, run.quizId),
      answered: Object.keys(run.answers).length,
      total: summary.questionCount,
    });

    if (displayRuns.length === limit) break;
  }

  return displayRuns;
}

function runHrefPath(source: RunSource, quizId: string): string {
  return source === "catalog"
    ? `quizzes/${encodeURIComponent(quizId)}/`
    : `library/quiz/?id=${encodeURIComponent(quizId)}`;
}

function mapSummariesById(
  summaries: readonly ContinueQuizSummary[],
): Map<string, ContinueQuizSummary> {
  return new Map(summaries.map((summary) => [summary.id, summary]));
}
