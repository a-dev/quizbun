import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const DOC_EXAMPLES_DIR = "docs/examples";

export interface DocExample {
  fileName: string;
  description: string;
  json: string;
}

export function parseExampleDescriptions(readmeSource: string): Map<string, string> {
  const descriptions = new Map<string, string>();
  const bulletPattern = /^- \[([a-z0-9-]+\.json)\]\([^()]+\):[ \t]*(\S.*)$/gm;

  for (const match of readmeSource.matchAll(bulletPattern)) {
    const [, fileName, description] = match;

    if (fileName !== undefined && description !== undefined) {
      descriptions.set(fileName, description.trim());
    }
  }

  return descriptions;
}

export function listDocExamples(examplesDir: string = DOC_EXAMPLES_DIR): DocExample[] {
  const directoryPath = resolve(process.cwd(), examplesDir);
  const readmeSource = readFileSync(resolve(directoryPath, "README.md"), "utf8");
  const descriptions = parseExampleDescriptions(readmeSource);

  return readdirSync(directoryPath)
    .filter((fileName) => fileName.endsWith(".json"))
    .sort((left, right) => left.localeCompare(right, "en"))
    .map((fileName) => {
      const description = descriptions.get(fileName);

      if (description === undefined) {
        throw new Error(
          `Example ${examplesDir}/${fileName} has no description bullet in ${examplesDir}/README.md.`,
        );
      }

      return {
        fileName,
        description,
        json: readFileSync(resolve(directoryPath, fileName), "utf8"),
      };
    });
}
