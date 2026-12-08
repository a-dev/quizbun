import type { Quiz } from "../quiz";

export interface StoredQuiz {
  quiz: Quiz;
  /** Import time, epoch milliseconds. */
  importedAt: number;
}

export interface QuizSummary {
  id: string;
  title: string;
  description?: string;
  tags: string[];
  questionCount: number;
  importedAt: number;
}

/**
 * Submitted answer payload by Question type: Option index for single-choice,
 * sorted Option indexes for multiple-choice, raw input string for input.
 */
export type SubmittedAnswer = number | number[] | string;

export interface QuestionProgress {
  contentHash: string;
  submittedAnswer: SubmittedAnswer;
  isCorrect: boolean;
}

export type RunSource = "catalog" | "library";

export interface Run {
  /** Primary key: `${source}:${quizId}`. */
  key: string;
  source: RunSource;
  quizId: string;
  answers: Record<string, QuestionProgress>;
  startedAt: number;
  /** Last answer save time, epoch milliseconds. */
  updatedAt: number;
  finishedAt?: number;
}

export type RunStatus =
  | { kind: "none" }
  | { kind: "in-progress"; answered: number; total: number }
  | { kind: "finished"; answered: number; total: number };
