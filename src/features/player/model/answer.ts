import { parseNumericInput } from "@/shared/lib/quiz";
import type { Question } from "@/shared/lib/quiz";
import type { SubmittedAnswer } from "@/shared/lib/storage";

export function draftIsSubmittable(
  question: Question,
  draft: SubmittedAnswer | undefined,
): boolean {
  if (draft === undefined) return false;

  switch (question.type) {
    case "single-choice":
      return typeof draft === "number";
    case "multiple-choice":
      return Array.isArray(draft) && draft.length > 0;
    case "input": {
      if (typeof draft !== "string" || draft.trim() === "") return false;

      return question.validation.mode === "text" || parseNumericInput(draft) !== undefined;
    }
  }
}

export function numericInputError(
  question: Question,
  draft: SubmittedAnswer | undefined,
): string | undefined {
  if (question.type !== "input" || question.validation.mode !== "numeric") return undefined;
  if (typeof draft !== "string" || draft.trim() === "") return undefined;

  return parseNumericInput(draft) === undefined
    ? "Enter a number, for example 42 or 3.14."
    : undefined;
}
