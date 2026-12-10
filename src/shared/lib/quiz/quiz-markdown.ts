import type { Image, InputValidation, Question, Quiz, Video } from "./schema";

export interface QuizMarkdownUrls {
  /** Absolute URL of the quiz's HTML page. */
  page: string;
  /** Absolute URL for an image `src` (an `https://` URL or a bare asset file name). */
  image: (src: string) => string;
}

const QUESTION_TYPE_LABELS: Record<Question["type"], string> = {
  "single-choice": "Single choice",
  "multiple-choice": "Multiple choice (select every correct option)",
  input: "Free input",
};

/**
 * Renders a Quiz as one Markdown document with every answer and explanation
 * visible. The player hides answers until the learner commits; this view is
 * for agents and readers who want the whole Quiz at once.
 */
export function renderQuizMarkdown(quiz: Quiz, urls: QuizMarkdownUrls): string {
  const facts = [
    `${quiz.questions.length} ${quiz.questions.length === 1 ? "question" : "questions"}`,
    quiz.tags.length > 0 ? `Tags: ${quiz.tags.join(", ")}` : undefined,
    quiz.author === undefined ? undefined : `Author: ${quiz.author}`,
    quiz.language === undefined ? undefined : `Language: ${quiz.language}`,
  ].filter((fact) => fact !== undefined);

  const blocks = [
    `# ${quiz.title}`,
    quiz.description,
    facts.join(" · "),
    `Take the quiz interactively: ${urls.page}`,
    ...quiz.questions.map((question, index) => renderQuestion(question, index + 1, urls)),
  ];

  return `${joinBlocks(blocks)}\n`;
}

function renderQuestion(question: Question, number: number, urls: QuizMarkdownUrls): string {
  const images = question.images ?? [];
  const placedWith = (placement: Image["placement"]) =>
    images
      .filter((image) => (image.placement ?? "question") === placement)
      .map((image) => renderImage(image, urls));

  return joinBlocks([
    `## ${number}. ${question.title}`,
    `Type: ${QUESTION_TYPE_LABELS[question.type]}`,
    question.description,
    ...placedWith("question"),
    ...(question.videos ?? []).map(renderVideo),
    question.type === "input"
      ? renderAcceptedAnswers(question.validation)
      : renderOptions(question),
    "### Explanation",
    question.explanation,
    ...placedWith("explanation"),
    question.references === undefined ? undefined : "### References",
    question.references,
  ]);
}

function renderOptions(question: Exclude<Question, { type: "input" }>): string {
  return question.options
    .map((option) => `- [${option.isCorrect ? "x" : " "}] ${option.text}`)
    .join("\n");
}

function renderAcceptedAnswers(validation: InputValidation): string {
  const answers = validation.acceptedAnswers.map((answer) => `- ${answer}`).join("\n");

  return `Accepted answers${matchingRule(validation)}:\n\n${answers}`;
}

function matchingRule(validation: InputValidation): string {
  if (validation.mode === "numeric") {
    return validation.tolerance ? ` (tolerance ±${validation.tolerance})` : "";
  }

  return validation.caseSensitive ? " (case-sensitive)" : "";
}

function renderImage(image: Image, urls: QuizMarkdownUrls): string {
  const markdown = `![${image.alt}](${urls.image(image.src)})`;

  return image.caption === undefined ? markdown : `${markdown}\n\n${image.caption}`;
}

function renderVideo(video: Video): string {
  const start = video.start ? `&t=${video.start}` : "";

  return `Video: https://www.youtube.com/watch?v=${video.id}${start}`;
}

function joinBlocks(blocks: ReadonlyArray<string | undefined>): string {
  return blocks.filter((block) => block !== undefined && block.trim() !== "").join("\n\n");
}
