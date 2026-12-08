import { expect, test } from "@playwright/test";

interface WebAppManifest {
  id: string;
  scope: string;
  start_url: string;
  icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
}

test("the web app manifest is served with base-correct URLs", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^application\/manifest\+json(?:;|$)/);

  const manifest = (await response.json()) as WebAppManifest;
  const urlFields = [
    manifest.id,
    manifest.scope,
    manifest.start_url,
    ...manifest.icons.map((icon) => icon.src),
  ];

  expect(urlFields).not.toHaveLength(0);
  for (const url of urlFields) {
    expect(url).toMatch(/^\/(?!\/)/);
  }
});

for (const path of ["/", "/quizzes/", "/library/", "/docs/"]) {
  test(`the ${path} page links install metadata`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      "href",
      "/icons/apple-touch-icon.png",
    );
  });
}
