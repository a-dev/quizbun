import { type Ref } from "react";

import { ThumbsDown, ThumbsUp } from "lucide-react";

import type { Question } from "@/shared/lib/quiz";
import { renderMarkdownField, renderMarkdownFieldText } from "@/shared/lib/render";
import { useSelectedVoice } from "@/shared/lib/speech";
import { MarkdownRender } from "@/shared/ui/markdown";
import { ReadAloudButton } from "@/shared/ui/read-aloud-button";

import { QuestionMedia } from "./question-media";

import { cx } from "#styles";
import styles from "./question-result.module.css";

interface QuestionResultProps {
  quizId: string;
  question: Question;
  isCorrect: boolean;
  id: string;
  ref?: Ref<HTMLOutputElement>;
}

export function QuestionResult({ quizId, question, isCorrect, id, ref }: QuestionResultProps) {
  const voice = useSelectedVoice();
  const explanationHtml = renderMarkdownField("explanation", question.explanation);
  const explanationText = renderMarkdownFieldText("explanation", question.explanation);
  const referencesHtml =
    question.references === undefined
      ? undefined
      : renderMarkdownField("questionReferences", question.references);

  return (
    <output id={id} ref={ref} tabIndex={-1} className={styles.root}>
      <div className={cx(styles.result, isCorrect ? styles.resultCorrect : styles.resultIncorrect)}>
        {isCorrect ? (
          <div className={styles.resultText}>
            <ThumbsUp size="16" className={styles.resultIcon} /> Correct!
          </div>
        ) : (
          <div className={styles.resultText}>
            <ThumbsDown size="16" className={styles.resultIcon} /> Incorrect
          </div>
        )}
        <ReadAloudButton text={explanationText} voice={voice} label="Read explanation aloud" />
      </div>
      <MarkdownRender content={explanationHtml} size="m" className={styles.explanation} />
      <QuestionMedia
        quizId={quizId}
        questionTitle={question.title}
        images={question.images}
        videos={question.videos}
        surface="explanation"
      />
      {referencesHtml !== undefined && (
        <section aria-labelledby={`${id}-references-title`} className={styles.references}>
          <h3 id={`${id}-references-title`} className={styles.referencesTitle}>
            References
          </h3>
          <MarkdownRender content={referencesHtml} size="xs" />
        </section>
      )}
    </output>
  );
}
