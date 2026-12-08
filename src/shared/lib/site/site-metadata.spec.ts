import { describe, expect, test } from "vitest";

import { SITE_BACKGROUND_COLOR, SITE_THEME_COLOR, SITE_THEME_COLOR_DARK } from "./site-metadata";

describe("site theme colors", () => {
  test("resolve from the main background tokens", () => {
    expect(SITE_THEME_COLOR).toBe("#4d85a8");
    expect(SITE_THEME_COLOR_DARK).toBe("#31566d");
    expect(SITE_BACKGROUND_COLOR).toBe("#f6f9fc");
  });
});
