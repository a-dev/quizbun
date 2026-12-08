import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { resolveColorToken } from "@/shared/lib/color";

export const SITE_NAME = "Quizbun";

export const SITE_DESCRIPTION =
  "Quizbun: explanation-first quizzes, bundled public catalog, and a library for your own quiz collection. All static, all open source, and all for learning.";

const stylesheets = ["colors.css", "palette.css"].map((file) =>
  readFileSync(resolve("src/shared/styles/vars", file), "utf8"),
);
const themeColor = resolveColorToken("--color-main-bg-dark", stylesheets);

export const SITE_THEME_COLOR = themeColor.light;

export const SITE_THEME_COLOR_DARK = themeColor.dark;

export const SITE_BACKGROUND_COLOR = resolveColorToken("--color-main-bg", stylesheets).light;
