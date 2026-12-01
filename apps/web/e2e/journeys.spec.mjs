// The three journeys that matter most: make an account, start a family, and subscribe.
// Each run uses a fresh email, so it needs a database where sign-ups need no email confirmation
// (the local Supabase from `supabase start`, or staging). Refuses to run against production.
import { test, expect } from "@playwright/test";

const base = process.env.SITE_URL || "http://localhost:3000";
test.skip(/heytribe\.app/.test(base) && !/staging|preview/.test(base), "journeys create real accounts: never against production");

const email = () => `journey+${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

async function signUp(page) {
  await page.goto("/app/");
  await page.locator('[data-act="auth-mode"][data-mode="signup"]').first().click();
  await page.fill("#au-email", email());
  await page.fill("#au-pw", "journey-Passw0rd!");
  await page.click("#au-go");
  await expect(page.locator('[data-act="onboard"][data-mode="create"]')).toBeVisible({ timeout: 20_000 });
}

async function startFamily(page) {
  await page.locator('[data-act="onboard"][data-mode="create"]').click();
  await page.fill("#tb-name", "The Journey family");
  await page.fill("#tb-you", "Alex");
  await page.click("#tb-go");
  await expect(page.getByText(/Your tribe is ready/)).toBeVisible({ timeout: 20_000 });
}

test("sign up", async ({ page }) => {
  await signUp(page);
});

test("sign up and start a family", async ({ page }) => {
  await signUp(page);
  await startFamily(page);
  // the new family opens on the family page, with its free trial
  await expect(page.getByText(/trial/i).first()).toBeVisible({ timeout: 20_000 });
});

test("subscribe from the plan card", async ({ page }) => {
  await signUp(page);
  await startFamily(page);
  const plan = page.locator("[data-plan]").first();
  const soon = page.getByText("Premium checkout opens soon.").first();
  await expect(plan.or(soon)).toBeVisible({ timeout: 20_000 });
  // Without Stripe test keys on this server, checkout isn't offered; that is the expected state locally.
  test.skip(await soon.isVisible(), "checkout needs Stripe test keys on this server (staging)");
  const [nav] = await Promise.all([page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 }), plan.click()]);
  expect(nav).toBeUndefined();
  await expect(page).toHaveURL(/checkout\.stripe\.com/);
});
