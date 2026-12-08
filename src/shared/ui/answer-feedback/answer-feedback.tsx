import { utils } from "#styles";

export type AnswerFeedback = "correct" | "incorrect";

const DESCRIPTION = {
  correct: "Correct Option",
  incorrect: "Your selection is incorrect",
} satisfies Record<AnswerFeedback, string>;

export function AnswerFeedbackDescription({ feedback }: { feedback: AnswerFeedback }) {
  return <span className={utils.visuallyHidden}>. {DESCRIPTION[feedback]}</span>;
}
