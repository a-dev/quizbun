import type { Page } from "@playwright/test";

import type { Quiz } from "../../src/shared/lib/quiz";

const DB_NAME = "quizbun";
const QUIZZES_STORE = "quizzes";
const RUNS_STORE = "runs";

async function putRecord(page: Page, storeName: string, record: unknown): Promise<void> {
  await page.evaluate(
    async ({ dbName, storeName, record }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(dbName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });

      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(storeName, "readwrite");
          transaction.objectStore(storeName).put(record);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { dbName: DB_NAME, storeName, record },
  );
}

export async function seedQuiz(page: Page, quiz: Quiz): Promise<void> {
  await putRecord(page, QUIZZES_STORE, { quiz, importedAt: Date.now() });
}

export async function seedCatalogRun(page: Page, quizId = "seeded-catalog-run"): Promise<void> {
  await putRecord(page, RUNS_STORE, {
    key: `catalog:${quizId}`,
    source: "catalog",
    quizId,
    answers: {},
    startedAt: Date.now(),
    updatedAt: Date.now(),
  });
}
