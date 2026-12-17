import { defineConfig, devices } from "@playwright/test";

const PORT = 3217;

// Runs against a production build: `npm run build` first.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: {
      NODE_OPTIONS: "--import ./e2e/fake-db.mjs",
      DATABASE_URL: "postgresql://e2e:e2e@db.e2e.invalid/e2e",
      DEMO_SHARE_TOKEN: "e2e-demo",
      OPENROUTER_API_KEY: "",
      GROQ_API_KEY: "",
      GEMINI_API_KEY: "",
    },
  },
});
