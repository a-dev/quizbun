import type { Quiz } from "@/shared/lib/quiz";

export type OptionOrderByQuestionId = Record<string, readonly number[]>;

export function shuffleOptionIndexes(
  optionCount: number,
  random: () => number = Math.random,
): number[] {
  const indexes = Array.from({ length: optionCount }, (_, index) => index);

  for (let index = indexes.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [indexes[index], indexes[swapIndex]] = [indexes[swapIndex]!, indexes[index]!];
  }

  return indexes;
}

export function createOptionOrderByQuestionId(
  quiz: Quiz,
  random: () => number = Math.random,
): OptionOrderByQuestionId {
  return Object.fromEntries(
    quiz.questions.flatMap((question) =>
      question.type === "input"
        ? []
        : [[question.id, shuffleOptionIndexes(question.options.length, random)]],
    ),
  );
}
