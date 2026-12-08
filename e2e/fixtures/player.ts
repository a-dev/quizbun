import { expect, type Locator, type Page } from "@playwright/test";

export function questionGroup(page: Page, questionNumber: number): Locator {
  return page.locator(`[data-question-number="${questionNumber}"]`);
}

export async function expectLocked(group: Locator): Promise<void> {
  await expect(group.getByRole("button", { name: "Submit" })).toBeHidden();
}

export async function expectUnlocked(group: Locator): Promise<void> {
  await expect(group.getByRole("button", { name: "Submit" })).toBeVisible();
}

export function pageSizeSelect(page: Page): Locator {
  return page.getByRole("main").getByRole("combobox");
}

export async function selectPageSize(page: Page, size: number): Promise<void> {
  const select = pageSizeSelect(page);
  await select.click();
  // The listbox is portalled to <body>, so options stay page-scoped; the exact
  // numeric name keeps them distinct from the voice picker's option labels.
  await page.getByRole("option", { name: String(size), exact: true }).click();
}
