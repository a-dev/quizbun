import type { ReactNode } from "react";
import { useState } from "react";

import type { Quiz } from "@/shared/lib/quiz";
import type { PlayerUrlState } from "@/shared/lib/routing";
import type { PageSize, RunSource } from "@/shared/lib/storage";
import { BackButton } from "@/shared/ui/breadcrumbs";
import { TopLineLoader } from "@/shared/ui/loader";
import { Note } from "@/shared/ui/note";

import { playerViewFromState } from "../model/player-route";
import type { PlayerView } from "../model/player-route";
import { usePlayerRoute } from "../model/use-player-route";
import { useRunStatus } from "../model/use-run-status";
import { DetailActions, DetailActionsFallback } from "./detail-actions";
import { QuestionPreviewList } from "./question-preview-list";
import { QuizDetailHeader } from "./quiz-detail-header";
import { ResetProgressDialog } from "./reset-progress-dialog";

import { layout } from "#styles";

export interface QuizDetailProps {
  quiz: Quiz;
  source: RunSource;
  backHref: string;
  backLabel: string;
  tagHref: (tag: string) => string;
  renderPlayer: (props: {
    quiz: Quiz;
    source: RunSource;
    urlView: PlayerView;
    urlQuestionId?: string;
    onUrlStateChange: (state: PlayerUrlState, pageSize?: PageSize) => void;
    onExit: () => void;
  }) => ReactNode;
}

export function QuizDetail({
  quiz,
  source,
  backHref,
  backLabel,
  tagHref,
  renderPlayer,
}: Readonly<QuizDetailProps>) {
  const { state, surface, enter, startHref, questionHref, exit, replace } = usePlayerRoute(quiz);
  const { status, answers, error, refresh, reset } = useRunStatus(source, quiz);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const [returnedFromPlayer, setReturnedFromPlayer] = useState(false);
  const focusArticleOnReturn = (node: HTMLElement | null) => {
    if (node !== null && returnedFromPlayer) {
      setReturnedFromPlayer(false);
      node.focus();
    }
  };

  const handleExit = () => {
    setReturnedFromPlayer(true);
    exit();
    void refresh();
  };

  const handleRetake = () => {
    void (async () => {
      if (await reset()) enter("questions");
    })();
  };

  const handleStart = () => enter("questions");

  const requestReset = () => setResetDialogOpen(true);

  const confirmReset = () => {
    setResetDialogOpen(false);
    void reset();
  };

  if (surface === "player") {
    return renderPlayer({
      quiz,
      source,
      urlView: playerViewFromState(state),
      urlQuestionId: state.questionId,
      onUrlStateChange: replace,
      onExit: handleExit,
    });
  }

  return (
    <article
      aria-labelledby="quiz-detail-title"
      tabIndex={-1}
      ref={focusArticleOnReturn}
      className={layout.page}
    >
      <BackButton href={backHref} text={backLabel} />
      <QuizDetailHeader quiz={quiz} runStatus={status} tagHref={tagHref} />

      {error !== undefined && <Note type="error">{error}</Note>}

      {status === undefined ? (
        <>
          <TopLineLoader />
          <DetailActionsFallback startHref={startHref} onStart={handleStart} />
        </>
      ) : (
        <DetailActions
          runStatus={status}
          onPlay={enter}
          onRetake={handleRetake}
          onResetRequest={requestReset}
        />
      )}

      <QuestionPreviewList
        quiz={quiz}
        answers={answers}
        questionHref={questionHref}
        onQuestionSelect={(questionId) => enter("questions", questionId)}
      />

      <ResetProgressDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        quizTitle={quiz.title}
        onConfirm={confirmReset}
      />
    </article>
  );
}
