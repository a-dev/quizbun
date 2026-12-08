export function parseQuizJson(rawText: string, sourceLabel: string): unknown {
  try {
    return JSON.parse(rawText);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(
        [
          `JSON syntax error in ${sourceLabel}:`,
          "Path: `root`",
          `Problem: ${error.message}`,
          "Fix: Provide exactly one valid JSON object with no markdown fences, comments, or trailing commas.",
        ].join("\n"),
        { cause: error },
      );
    }

    throw error;
  }
}
