import {
  renderInlineMarkdown,
  renderInlineMarkdownPlainText,
  renderMarkdown,
  renderMarkdownPlainText,
} from "./markdown";

export type MarkdownTier = "full" | "inline" | "plain";

export type MarkdownField =
  | "acceptedAnswerDisplay"
  | "explanation"
  | "imageCaption"
  | "optionText"
  | "questionDescription"
  | "questionReferences"
  | "questionTitle"
  | "quizDescription"
  | "quizTitle"
  | "tag";

export const MARKDOWN_FIELD_TIERS: Record<MarkdownField, MarkdownTier> = {
  acceptedAnswerDisplay: "inline",
  explanation: "full",
  imageCaption: "inline",
  optionText: "inline",
  questionDescription: "full",
  questionReferences: "full",
  questionTitle: "inline",
  quizDescription: "full",
  quizTitle: "inline",
  tag: "plain",
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Renders a field through its tier. Always returns HTML-safe output. */
export function renderMarkdownField(field: MarkdownField, value: string): string {
  switch (MARKDOWN_FIELD_TIERS[field]) {
    case "full":
      return renderMarkdown(value);
    case "inline":
      return renderInlineMarkdown(value);
    case "plain":
      return escapeHtml(value);
  }
}

export function renderMarkdownFieldText(field: MarkdownField, value: string): string {
  switch (MARKDOWN_FIELD_TIERS[field]) {
    case "full":
      return renderMarkdownPlainText(value);
    case "inline":
      return renderInlineMarkdownPlainText(value);
    case "plain":
      return value;
  }
}
