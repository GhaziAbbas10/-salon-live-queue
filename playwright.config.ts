import { defineConfig } from "@playwright/test";

// The e2e test talks to the real Supabase project from .env.local (demo salon).
try {
  process.loadEnvFile(".env.local");
} catch {
  // Env vars may come from the shell instead.
}

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
