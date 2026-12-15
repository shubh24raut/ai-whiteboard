import { expect, test } from "@playwright/test";

// What someone without an account sees. Signed-in behaviour is covered by the
// route tests in tests/, which need no real login.

test.beforeEach(async ({ context, page }) => {
  // Clerk's development mode otherwise redirects to Clerk's own site first.
  await context.addCookies([
    {
      name: "__clerk_db_jwt",
      value: "e2e",
      domain: "localhost",
      path: "/",
    },
  ]);
  await page.route(/clerk/, (route) =>
    new URL(route.request().url()).hostname === "localhost"
      ? route.continue()
      : route.abort(),
  );
});

test("the landing page leads to the demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "View live demo" }).click();
  await expect(page).toHaveURL(/\/s\/e2e-demo/);
  await expect(page.getByText("Demo board", { exact: true })).toBeVisible();
});

test("the demo is view-only and hides unreviewed AI text", async ({ page }) => {
  const response = await page.goto("/s/e2e-demo?view=doc");
  await expect(page.getByText("Written by a person.")).toBeVisible();
  expect(await response!.text()).not.toContain("Nobody has reviewed");
  await expect(page.locator("[contenteditable=true]")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("a wrong link says so", async ({ page }) => {
  const response = await page.goto("/s/wrong");
  expect(response!.status()).toBe(404);
  await expect(page.getByText("Nothing here")).toBeVisible();
});

test("boards and their data need a login", async ({ request }) => {
  const id = "11111111-1111-4111-8111-111111111111";
  const page = await request.get(`/board/${id}`, { maxRedirects: 0 });
  expect(page.status()).toBe(307);
  expect(page.headers().location).toContain("sign-in");
  for (const path of ["canvas", "doc", "share"]) {
    const res = await request.get(`/api/${path}?projectId=${id}`);
    expect(res.status(), path).toBe(401);
  }
});

test("fits a phone, and can't be framed", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  const response = await page.goto("/");
  expect(response!.headers()["x-frame-options"]).toBe("DENY");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
