import type { Quiz } from "@/shared/lib/quiz";
import type { PlayerUrlState } from "@/shared/lib/routing";
import type { PageSize, RunSource } from "@/shared/lib/storage";
import { TopLineLoader } from "@/shared/ui/loader";
import { Note } from "@/shared/ui/note";

import { usePlayer } from "../model/use-player";
import type { View } from "../model/use-player";
import { PlayerFrame } from "./player-frame";
import { QuestionsView } from "./questions-view";
import { Summary } from "./summary";

export interface PlayerProps {
  quiz: Quiz;
  source: RunSource;
  urlView?: View;
  urlQuestionId?: string;
  onUrlStateChange?: (state: PlayerUrlState, pageSize?: PageSize) => void;
  onExit: () => void;
}

export function PlayerRuntime({
  quiz,
  source,
  urlView = "questions",
  urlQuestionId,
  onUrlStateChange,
  onExit,
}: Readonly<PlayerProps>) {
  const player = usePlayer({ quiz, source, urlView, urlQuestionId, onUrlStateChange });

  if (player.status === "load-error") {
    return <Note type="error">Could not load the Run: {player.error}</Note>;
  }

  if (player.status === "loading" || player.currentPage === undefined) {
    return (
      <PlayerFrame quiz={quiz} headingRef={player.headingRef} onExit={onExit}>
        <TopLineLoader />
      </PlayerFrame>
    );
  }

  if (player.view === "summary") {
    return (
      <Summary
        quiz={quiz}
        answers={player.answers}
        headingRef={player.headingRef}
        onReviewQuestion={player.reviewQuestion}
        onRetake={player.retake}
        onBack={onExit}
      />
    );
  }

  return (
    <QuestionsView
      quiz={quiz}
      pages={player.pages}
      currentPage={player.currentPage}
      pageSize={player.pageSize}
      submitted={player.submitted}
      complete={player.complete}
      optionOrderByQuestionId={player.optionOrderByQuestionId}
      error={player.error}
      headingRef={player.headingRef}
      onSubmit={player.onSubmit}
      onChangePageSize={player.changePageSize}
      onGoToPage={player.goToPage}
      onFinish={player.showSummary}
      onExit={onExit}
    />
  );
}
