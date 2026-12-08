import { useEffect, useState } from "react";

import { messageFromError } from "@/shared/lib/errors";
import type { Quiz } from "@/shared/lib/quiz";
import { getRunStatusAndAnswers, reconcileRunWithQuiz, resetRun } from "@/shared/lib/storage";
import type { QuestionProgress, RunSource, RunStatus } from "@/shared/lib/storage";

export interface RunStatusController {
  status: RunStatus | undefined;
  answers: Record<string, QuestionProgress> | undefined;
  error: string | undefined;
  refresh: () => Promise<void>;
  reset: () => Promise<boolean>;
}

export function useRunStatus(source: RunSource, quiz: Quiz): RunStatusController {
  const [status, setStatus] = useState<RunStatus | undefined>(undefined);
  const [answers, setAnswers] = useState<Record<string, QuestionProgress> | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        if (source === "catalog") await reconcileRunWithQuiz(source, quiz);

        const next = await getRunStatusAndAnswers(source, quiz);
        if (!cancelled) {
          setStatus(next.status);
          setAnswers(next.answers);
        }
      } catch (loadError) {
        if (!cancelled) setError(messageFromError(loadError));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [quiz, source]);

  const refresh = async () => {
    try {
      const next = await getRunStatusAndAnswers(source, quiz);
      setStatus(next.status);
      setAnswers(next.answers);
    } catch (refreshError) {
      setError(messageFromError(refreshError));
    }
  };

  const reset = async (): Promise<boolean> => {
    setError(undefined);

    try {
      await resetRun(source, quiz.id);
      const next = await getRunStatusAndAnswers(source, quiz);
      setStatus(next.status);
      setAnswers(next.answers);
      return true;
    } catch (resetError) {
      setError(messageFromError(resetError));
      return false;
    }
  };

  return { status, answers, error, refresh, reset };
}
