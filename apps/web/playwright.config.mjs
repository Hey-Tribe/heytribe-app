// Browser journeys (Playwright): sign up, start a family, and subscribe. Run against a server that uses a
// local or staging Supabase, never production, because they create real accounts:
//   SITE_URL=http://localhost:3000 pnpm test:journeys
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: process.env.SITE_URL || "http://localhost:3000", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } }
  ]
});
