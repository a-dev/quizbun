import type { Quiz } from "@/shared/lib/quiz";
import { tagFilterHref, withBase } from "@/shared/lib/routing";

import { Player } from "@/features/player";
import { QuizDetail } from "@/features/quiz-detail";

interface CatalogQuizScreenProps {
  quiz: Quiz;
}

export function CatalogQuizScreen({ quiz }: CatalogQuizScreenProps) {
  return (
    <QuizDetail
      quiz={quiz}
      source="catalog"
      backHref={withBase("quizzes/")}
      backLabel="Back to the catalog"
      tagHref={(tag) => tagFilterHref("quizzes/", tag)}
      renderPlayer={(props) => <Player {...props} />}
    />
  );
}
