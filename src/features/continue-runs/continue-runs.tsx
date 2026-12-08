import type { PublicQuizSummary } from "@/shared/lib/content";
import { withBase } from "@/shared/lib/routing";
import { SectionTitle } from "@/shared/ui/section-title";

import { QuizCard } from "@/entities/quiz";

import { useContinueRuns } from "./use-continue-runs";

import { layout } from "#styles";

interface ContinueRunsProps {
  catalogSummaries: PublicQuizSummary[];
}

export function ContinueRuns({ catalogSummaries }: ContinueRunsProps) {
  const runs = useContinueRuns(catalogSummaries);

  if (runs.length === 0) return null;

  return (
    <section aria-labelledby="continue-learning" className={layout.section}>
      <SectionTitle title="Continue learning" />
      <div className={layout.quizCardGrid}>
        {runs.map((run) => (
          <QuizCard
            key={run.key}
            summary={{
              id: run.key,
              title: run.title,
              tags: [],
              questionCount: run.total,
              answeredCount: run.answered,
            }}
            href={withBase(run.hrefPath)}
            size="s"
          />
        ))}
      </div>
    </section>
  );
}
