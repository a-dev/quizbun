import { withBase } from "./with-base";

export function quizAssetUrl(quizId: string, fileName: string): string {
  return withBase(`quiz-assets/${quizId}/${fileName}`);
}

export function resolveImageSrc(quizId: string, src: string): string {
  return src.startsWith("https://") ? src : quizAssetUrl(quizId, src);
}
