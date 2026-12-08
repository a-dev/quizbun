import type { Question } from "@/shared/lib/quiz";
import { renderMarkdownField } from "@/shared/lib/render";
import type { SubmittedAnswer } from "@/shared/lib/storage";
import type { AnswerFeedback } from "@/shared/ui/answer-feedback";
import { Checkbox, CheckboxGroup } from "@/shared/ui/checkbox";
import { InputField } from "@/shared/ui/input";
import { MarkdownRender } from "@/shared/ui/markdown";
import { Radio, RadioGroup } from "@/shared/ui/radio";

interface AnswerControlProps {
  question: Question;
  answer: SubmittedAnswer | undefined;
  disabled: boolean;
  showAnswerFeedback?: boolean;
  idPrefix: string;
  inputError: string | undefined;
  optionOrder: readonly number[] | undefined;
  onDraftChange: (draft: SubmittedAnswer) => void;
  onSubmit: () => void;
}

function optionFeedback(
  show: boolean,
  isCorrect: boolean,
  isSelected: boolean,
): AnswerFeedback | undefined {
  if (!show) return undefined;
  if (isCorrect) return "correct";

  return isSelected ? "incorrect" : undefined;
}

export function AnswerControl({
  question,
  answer,
  disabled,
  showAnswerFeedback = false,
  idPrefix,
  inputError,
  optionOrder,
  onDraftChange,
  onSubmit,
}: Readonly<AnswerControlProps>) {
  const optionsHtml =
    question.type === "input"
      ? []
      : question.options.map((option) => renderMarkdownField("optionText", option.text));
  const displayedOptionIndexes = optionOrder ?? optionsHtml.map((_, optionIndex) => optionIndex);

  const hintId = `${idPrefix}-answer-hint`;

  switch (question.type) {
    case "single-choice":
      return (
        <RadioGroup
          aria-describedby={hintId}
          disabled={disabled}
          name={`${idPrefix}-options`}
          value={typeof answer === "number" ? answer : null}
          onValueChange={(value) => onDraftChange(value as number)}
        >
          {displayedOptionIndexes.map((optionIndex) => (
            <Radio
              key={optionIndex}
              value={optionIndex}
              feedback={optionFeedback(
                showAnswerFeedback,
                question.options[optionIndex]!.isCorrect,
                answer === optionIndex,
              )}
            >
              <MarkdownRender as="span" content={optionsHtml[optionIndex]!} size="m" />
            </Radio>
          ))}
        </RadioGroup>
      );

    case "multiple-choice":
      return (
        <CheckboxGroup
          aria-describedby={hintId}
          disabled={disabled}
          value={Array.isArray(answer) ? answer.map(String) : []}
          onValueChange={(values) => onDraftChange(values.map(Number).sort((a, b) => a - b))}
        >
          {displayedOptionIndexes.map((optionIndex) => (
            <Checkbox
              key={optionIndex}
              value={String(optionIndex)}
              feedback={optionFeedback(
                showAnswerFeedback,
                question.options[optionIndex]!.isCorrect,
                Array.isArray(answer) && answer.includes(optionIndex),
              )}
            >
              <MarkdownRender as="span" content={optionsHtml[optionIndex]!} size="m" />
            </Checkbox>
          ))}
        </CheckboxGroup>
      );

    case "input":
      return (
        <InputField
          label="Your answer"
          type="text"
          inputMode={question.validation.mode === "numeric" ? "decimal" : "text"}
          error={inputError}
          disabled={disabled}
          value={typeof answer === "string" ? answer : ""}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onSubmit();
            }
          }}
        />
      );
  }
}
