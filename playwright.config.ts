import { defineConfig } from "@playwright/test";

// Needs a running app: `npm run dev`, or BASE_URL=https://<deployment>.convex.site
export default defineConfig({
  testDir: "e2e",
  timeout: 150_000,
  use: {
    actionTimeout: 8_000,
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",
    launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ["--no-sandbox"] } : {},
  },
});
