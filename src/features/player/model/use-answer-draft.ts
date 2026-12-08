import { useState } from "react";

import type { Question } from "@/shared/lib/quiz";
import type { QuestionProgress, SubmittedAnswer } from "@/shared/lib/storage";

import { draftIsSubmittable, numericInputError } from "./answer";

export interface AnswerDraft {
  answer: SubmittedAnswer | undefined;
  isLocked: boolean;
  submittable: boolean;
  inputError: string | undefined;
  setDraft: (draft: SubmittedAnswer) => void;
  takeSubmittable: () => SubmittedAnswer | undefined;
}

export function useAnswerDraft(
  question: Question,
  progress: QuestionProgress | undefined,
): AnswerDraft {
  const [draft, setDraft] = useState<SubmittedAnswer | undefined>(undefined);

  const isLocked = progress !== undefined;
  const submittable = draftIsSubmittable(question, draft);

  return {
    answer: isLocked ? progress.submittedAnswer : draft,
    isLocked,
    submittable,
    inputError: isLocked ? undefined : numericInputError(question, draft),
    setDraft,
    takeSubmittable: () => (submittable ? draft : undefined),
  };
}
