import type { ReactNode } from "react";

import { renderInlineMarkdownExcerpt, renderMarkdownFieldText } from "@/shared/lib/render";
import type { QuizSummary } from "@/shared/lib/storage";
import { Badge } from "@/shared/ui/badge";
import { LinkArrow } from "@/shared/ui/link-arrow";
import { MarkdownRender } from "@/shared/ui/markdown";

import { cx, typography } from "#styles";
import styles from "./quiz-card.module.css";

export type QuizCardSummary = Pick<
  QuizSummary,
  "id" | "title" | "description" | "tags" | "questionCount"
> & {
  addedAt?: string;
  answeredCount?: number;
};

export interface QuizCardProps {
  summary: QuizCardSummary;
  href: string;
  showDescription?: boolean;
  showCreatedAt?: boolean;
  isPreview?: boolean;
  size?: "s" | "m";
  tagHref?: (tag: string) => string;
  actions?: ReactNode;
}

const addedDateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

const SIZE_CLASS = {
  s: styles.sizeS,
  m: styles.sizeM,
};

const TITLE_SIZE_CLASS = {
  s: typography.h4,
  m: typography.h3,
};

const DESCRIPTION_EXCERPT_MAX_LENGTH = 180;

export function QuizCard({
  summary,
  href,
  showCreatedAt = false,
  showDescription = false,
  isPreview = false,
  size = "m",
  tagHref,
  actions,
}: Readonly<QuizCardProps>) {
  const descriptionExcerpt =
    showDescription && summary.description !== undefined
      ? renderInlineMarkdownExcerpt(firstParagraph(summary.description), {
          maxLength: DESCRIPTION_EXCERPT_MAX_LENGTH,
        })
      : undefined;

  const questionsLabelPluralized = `${summary.questionCount} ${summary.questionCount === 1 ? "question" : "questions"}`;

  return (
    <article
      aria-labelledby={`quiz-title-${summary.id}`}
      className={cx(styles.root, SIZE_CLASS[size])}
    >
      <div className={styles.header}>
        <div className={styles.meta}>
          <span className={styles.counter}>{questionsLabelPluralized}</span>{" "}
          {showCreatedAt && summary.addedAt && (
            <time dateTime={summary.addedAt} className={styles.addedAt}>
              {" "}
              • {addedDateFormatter.format(new Date(summary.addedAt))}
            </time>
          )}
          {!!summary.answeredCount && (
            <span>
              • <span className={styles.answeredCount}>{summary.answeredCount} answered</span>
            </span>
          )}
        </div>
        {actions}
      </div>
      <h3 id={`quiz-title-${summary.id}`} className={TITLE_SIZE_CLASS[size]}>
        {isPreview ? (
          <span className={cx(typography.hLink, styles.titleLink)}>
            {renderMarkdownFieldText("quizTitle", summary.title)}
          </span>
        ) : (
          <a href={href} className={cx(typography.hLink, styles.titleLink)}>
            {renderMarkdownFieldText("quizTitle", summary.title)}
            <LinkArrow size={18} length={1.4} motion="bounce" className={styles.arrowLink} />
          </a>
        )}
      </h3>
      {descriptionExcerpt !== undefined && (
        <MarkdownRender
          as="p"
          content={descriptionExcerpt}
          size="s"
          className={styles.description}
        />
      )}
      {summary.tags.length > 0 && (
        <ul aria-label="Tags" className={styles.tags}>
          {summary.tags.map((tag) => (
            <li key={tag}>
              <Badge size="s" href={isPreview ? undefined : tagHref?.(tag)}>
                {tag}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function firstParagraph(markdown: string): string {
  return markdown.split(/\n\s*\n/, 1)[0].trim();
}
