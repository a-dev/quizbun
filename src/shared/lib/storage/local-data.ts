import { QUIZZES_STORE, requestToPromise, RUNS_STORE, withTransaction } from "./db";

export async function hasStoredData(): Promise<boolean> {
  return withTransaction([QUIZZES_STORE, RUNS_STORE], "readonly", async (transaction) => {
    const [quizCount, runCount] = await Promise.all([
      requestToPromise(transaction.objectStore(QUIZZES_STORE).count()),
      requestToPromise(transaction.objectStore(RUNS_STORE).count()),
    ]);

    return quizCount > 0 || runCount > 0;
  });
}
