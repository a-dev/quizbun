import type { Ref } from "react";

import type { Quiz } from "@/shared/lib/quiz";
import { renderMarkdownFieldText } from "@/shared/lib/render";
import { Badge } from "@/shared/ui/badge";
import { BackButton } from "@/shared/ui/breadcrumbs";
import { Button } from "@/shared/ui/button";
import { Note } from "@/shared/ui/note";

import type { Answers } from "../model/run-engine";
import { countCorrect } from "../model/run-engine";

import { layout, typography } from "#styles";
import styles from "./summary.module.css";

const MAX_PREVIEW_LENGTH = 90;

function scoreNoteType(correct: number, total: number) {
  if (correct === total) {
    return "success";
  }
  if (correct === 0) {
    return "error";
  }
  return "warning";
}

function previewTitle(title: string): string {
  const text = renderMarkdownFieldText("questionTitle", title).trim();
  if (text.length <= MAX_PREVIEW_LENGTH) {
    return text;
  }

  const slice = text.slice(0, MAX_PREVIEW_LENGTH);
  const lastSpace = slice.lastIndexOf(" ");
  return `${slice.slice(0, lastSpace > 0 ? lastSpace : MAX_PREVIEW_LENGTH).trimEnd()}…`;
}

interface SummaryProps {
  quiz: Quiz;
  answers: Answers;
  headingRef?: Ref<HTMLHeadingElement>;
  onReviewQuestion: (questionId: string) => void;
  onRetake: () => void;
  onBack: () => void;
}

export function Summary({
  quiz,
  answers,
  headingRef,
  onReviewQuestion,
  onRetake,
  onBack,
}: SummaryProps) {
  const correct = countCorrect(quiz, answers);
  const total = quiz.questions.length;

  return (
    <section aria-labelledby="run-summary-title" className={layout.section}>
      <BackButton onClick={onBack}>Back</BackButton>
      <h2 id="run-summary-title" ref={headingRef} className={typography.h1}>
        Summary
      </h2>

      <Note type={scoreNoteType(correct, total)} className={typography.body}>
        {correct} of {total} correct
      </Note>

      <ol className={styles.list}>
        {quiz.questions.map((question, index) => {
          const isCorrect = answers[question.id]?.isCorrect === true;

          return (
            <li key={question.id} className={styles.item}>
              <span className={styles.position}>{index + 1}</span>
              <Badge className={styles.badge} intent={isCorrect ? "success" : "error"}>
                {isCorrect ? "Correct" : "Incorrect"}
              </Badge>
              <Button
                className={styles.review}
                size="s"
                variant="ghost"
                onClick={() => onReviewQuestion(question.id)}
              >
                Review
              </Button>
              <p className={styles.preview}>{previewTitle(question.title)}</p>
            </li>
          );
        })}
      </ol>

      <Button onClick={onRetake} className={styles.retake}>
        Retake
      </Button>
    </section>
  );
}
