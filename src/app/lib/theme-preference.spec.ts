import { describe, expect, test } from "vitest";

import {
  getToggledThemePreference,
  metaColorSchemeFor,
  normalizeThemePreference,
  RESOLVED_THEMES,
  THEME_PREFERENCES,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme-preference";

const renderedTheme = (preference: ThemePreference, systemTheme: ResolvedTheme) =>
  preference === "system" ? systemTheme : preference;

describe("theme preference", () => {
  test("normalizes unknown values to system", () => {
    expect(normalizeThemePreference("light")).toBe("light");
    expect(normalizeThemePreference("dark")).toBe("dark");
    expect(normalizeThemePreference("system")).toBe("system");
    expect(normalizeThemePreference("sepia")).toBe("system");
    expect(normalizeThemePreference(null)).toBe("system");
  });

  test("toggles to the opposite of what is on screen", () => {
    expect(getToggledThemePreference("system", "light")).toBe("dark");
    expect(getToggledThemePreference("light", "light")).toBe("dark");
    expect(getToggledThemePreference("dark", "light")).toBe("system");

    expect(getToggledThemePreference("system", "dark")).toBe("light");
    expect(getToggledThemePreference("dark", "dark")).toBe("light");
    expect(getToggledThemePreference("light", "dark")).toBe("system");
  });

  test("toggling twice returns to the theme it started on", () => {
    RESOLVED_THEMES.forEach((systemTheme) => {
      THEME_PREFERENCES.forEach((preference) => {
        const once = getToggledThemePreference(preference, systemTheme);
        const twice = getToggledThemePreference(once, systemTheme);

        expect(renderedTheme(twice, systemTheme)).toBe(renderedTheme(preference, systemTheme));
      });
    });
  });

  test("narrows the color-scheme metadata to a pinned scheme", () => {
    expect(metaColorSchemeFor("light")).toBe("light");
    expect(metaColorSchemeFor("dark")).toBe("dark");
    expect(metaColorSchemeFor("system")).toBe("light dark");
  });
});
