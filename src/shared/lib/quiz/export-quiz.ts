import type { Quiz } from "./schema";

export function downloadQuizJson(quiz: Quiz): void {
  const json = JSON.stringify(quiz, null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${quiz.id}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
