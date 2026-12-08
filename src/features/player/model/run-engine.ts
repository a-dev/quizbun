import type { Question, Quiz } from "@/shared/lib/quiz";
import type { PageSize } from "@/shared/lib/storage";
import type { QuestionProgress } from "@/shared/lib/storage";

export interface PlayerQuestion {
  question: Question;
  index: number;
  progress: QuestionProgress | undefined;
}

export interface PlayerPage {
  index: number;
  questions: PlayerQuestion[];
}

export type Answers = Record<string, QuestionProgress>;

export function chunkIntoPages(quiz: Quiz, answers: Answers, pageSize: PageSize): PlayerPage[] {
  const pages: PlayerPage[] = [];

  for (let start = 0; start < quiz.questions.length; start += pageSize) {
    pages.push({
      index: pages.length,
      questions: quiz.questions.slice(start, start + pageSize).map((question, offset) => ({
        question,
        index: start + offset,
        progress: answers[question.id],
      })),
    });
  }

  return pages;
}

export function countSubmitted(quiz: Quiz, answers: Answers): number {
  return quiz.questions.filter((question) => answers[question.id] !== undefined).length;
}

export function isRunComplete(quiz: Quiz, answers: Answers): boolean {
  return countSubmitted(quiz, answers) === quiz.questions.length;
}

export function firstUnsubmittedPageIndex(pages: PlayerPage[]): number {
  const found = pages.find((page) => page.questions.some(({ progress }) => progress === undefined));

  return found?.index ?? 0;
}

export function pageIndexAfterResize(
  currentPageIndex: number,
  oldPageSize: PageSize,
  newPageSize: PageSize,
): number {
  return Math.floor((currentPageIndex * oldPageSize) / newPageSize);
}

export function pageIndexForQuestionId(pages: readonly PlayerPage[], questionId: string): number {
  return (
    pages.find((page) => page.questions.some(({ question }) => question.id === questionId))
      ?.index ?? 0
  );
}

export function firstQuestionIdOnPage(page: PlayerPage): string {
  return page.questions[0]?.question.id ?? "";
}

export function countCorrect(quiz: Quiz, answers: Answers): number {
  return quiz.questions.filter((question) => answers[question.id]?.isCorrect === true).length;
}
