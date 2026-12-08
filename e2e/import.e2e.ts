import { expect, test, type Page } from "@playwright/test";

import { quizLinkPath } from "./fixtures/quiz-link";
import { changedContentHashQuiz, contentHashQuiz, singleChoiceQuiz } from "./fixtures/quizzes";
import { questionGroup } from "./fixtures/player";
import { seedQuiz } from "./fixtures/seed";

async function importQuiz(page: Page, quiz = singleChoiceQuiz) {
  await page.goto("/import/");
  await page.getByLabel("Paste quiz JSON").fill(JSON.stringify(quiz, null, 2));
  await page.getByRole("button", { name: "Validate" }).click();
}

test("Import validates JSON through the UI and saves the Quiz to the Library", async ({ page }) => {
  await importQuiz(page);

  await expect(page.getByRole("article", { name: singleChoiceQuiz.title })).toBeVisible();

  await page.getByRole("button", { name: "Save to Library" }).click();

  await expect(page).toHaveURL(/\/library\/quiz\/\?id=e2e-single-choice$/);
  await expect(page.getByRole("heading", { name: singleChoiceQuiz.title })).toBeVisible();

  await page.getByRole("link", { name: "Back to the Library" }).click();

  await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();
  await expect(page.getByRole("link", { name: singleChoiceQuiz.title })).toBeVisible();
});

test("Import invalidates only changed Questions when Content hashes differ", async ({ page }) => {
  await page.goto("/library/");
  await expect(page.getByRole("region", { name: "Your quizzes" })).toBeVisible();
  await seedQuiz(page, contentHashQuiz);
  await page.goto(`/library/quiz/?id=${contentHashQuiz.id}`);

  await page.getByRole("button", { name: "Start" }).click();

  const stableQuestion = questionGroup(page, 1);
  await stableQuestion.getByRole("radio", { name: "A" }).check();
  await stableQuestion.getByRole("button", { name: "Submit" }).click();

  const editedQuestion = questionGroup(page, 2);
  await editedQuestion.getByRole("radio", { name: "B" }).check();
  await editedQuestion.getByRole("button", { name: "Submit" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 of 2 correct" })).toBeVisible();

  await importQuiz(page, changedContentHashQuiz);
  await page.getByRole("button", { name: "Save to Library" }).click();

  const dialog = page.getByRole("dialog", { name: "A quiz with this id already exists" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Replace" }).click();

  await expect(page).toHaveURL(/\/library\/quiz\/\?id=e2e-content-hash$/);
  await expect(page.getByText("1 of 2 answered")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();

  await page.getByRole("button", { name: "Continue" }).click();

  await expect(stableQuestion.getByRole("radio").first()).toBeDisabled();
  await expect(stableQuestion.getByRole("status")).toContainText("Correct!");
  await expect(editedQuestion).toContainText("Which letter follows A");
  await expect(editedQuestion.getByRole("radio").first()).toBeEnabled();
  await expect(editedQuestion.getByRole("button", { name: "Submit" })).toBeDisabled();
});

test("A Quiz link opens in Import, saves, and plays", async ({ page }) => {
  await page.goto(await quizLinkPath(singleChoiceQuiz));

  await expect(page.getByRole("article", { name: singleChoiceQuiz.title })).toBeVisible();
  expect(page.url()).not.toContain("qos");

  await page.getByRole("button", { name: "Save to Library" }).click();

  await expect(page).toHaveURL(/\/library\/quiz\/\?id=e2e-single-choice$/);

  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("radio", { name: "0" }).check();
  await page.getByRole("button", { name: "Submit" }).click();

  await expect(questionGroup(page, 1).getByRole("status")).toContainText("Correct!");
});

test("Back after saving a linked Quiz does not bring the link payload back", async ({ page }) => {
  await page.goto(await quizLinkPath(singleChoiceQuiz));
  await page.getByRole("button", { name: "Save to Library" }).click();
  await expect(page).toHaveURL(/\/library\/quiz\/\?id=e2e-single-choice$/);

  await page.goBack();

  await expect(page).toHaveURL(/\/import\/$/);
  expect(page.url()).not.toContain("qos");
});
