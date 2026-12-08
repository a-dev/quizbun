import type { ReactNode, Ref } from "react";

import type { Quiz } from "@/shared/lib/quiz";
import { renderMarkdownFieldText } from "@/shared/lib/render";
import { BackButton } from "@/shared/ui/breadcrumbs";

import { cx, typography } from "#styles";
import styles from "./player-frame.module.css";

interface PlayerFrameProps {
  quiz: Quiz;
  headingRef?: Ref<HTMLHeadingElement>;
  statusBar?: ReactNode;
  onExit: () => void;
  children: ReactNode;
}

export function PlayerFrame({ quiz, headingRef, statusBar, onExit, children }: PlayerFrameProps) {
  return (
    <section aria-labelledby="player-page-title" className={styles.root}>
      <BackButton onClick={onExit} text="Back to quiz details" />
      <header className={styles.header}>
        <h1
          id="player-page-title"
          ref={headingRef}
          dangerouslySetInnerHTML={{ __html: renderMarkdownFieldText("quizTitle", quiz.title) }}
          className={cx(typography.h1, styles.title)}
        />
        {statusBar}
      </header>
      {children}
    </section>
  );
}
