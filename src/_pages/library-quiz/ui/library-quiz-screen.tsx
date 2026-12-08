import { Player } from "@/features/player";
import { QuizDetailView } from "@/features/quiz-detail";

export function LibraryQuizScreen() {
  return <QuizDetailView renderPlayer={(props) => <Player {...props} />} />;
}
