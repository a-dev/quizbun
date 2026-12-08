import { useEffect, useState } from "react";

import type { PublicQuizSummary } from "@/shared/lib/content";
import { listQuizzes, listUnfinishedRuns } from "@/shared/lib/storage";

import { resolveContinueRuns, type ContinueRunDisplay } from "./continue-runs-model";

const MAX_CONTINUE_RUNS = 6;

export function useContinueRuns(catalogSummaries: PublicQuizSummary[]): ContinueRunDisplay[] {
  const [continueRuns, setContinueRuns] = useState<ContinueRunDisplay[]>([]);

  useEffect(() => {
    let isActive = true;

    async function load() {
      try {
        const [runs, librarySummaries] = await Promise.all([listUnfinishedRuns(), listQuizzes()]);

        if (!isActive) return;

        setContinueRuns(
          resolveContinueRuns({
            runs,
            catalogSummaries,
            librarySummaries,
            limit: MAX_CONTINUE_RUNS,
          }),
        );
      } catch {
        if (isActive) setContinueRuns([]);
      }
    }

    void load();

    return () => {
      isActive = false;
    };
  }, [catalogSummaries]);

  return continueRuns;
}
