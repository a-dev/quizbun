import { Button } from "@/shared/ui/button";
import { Note } from "@/shared/ui/note";

interface NoFilterMatchesProps {
  onClearFilters: () => void;
}

export function NoFilterMatches({ onClearFilters }: NoFilterMatchesProps) {
  return (
    <Note type="warning">
      <p>
        No quizzes match the selected filters.{" "}
        <Button variant="destructive" size="s" onClick={onClearFilters}>
          Clear filters
        </Button>{" "}
        to see all quizzes.
      </p>
    </Note>
  );
}
