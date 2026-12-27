import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:3204";

// For people: `npm run demo` builds the app and plays the demonstration in a visible browser.
export default defineConfig({
  testDir: ".",
  outputDir: "../test-results/demo",
  workers: 1,
  reporter: "line",
  use: { baseURL: url, colorScheme: "light", viewport: { width: 1440, height: 810 }, launchOptions: { slowMo: 250 } },
  webServer: { command: "npm run build && npm run start -- --hostname 127.0.0.1 --port 3204", cwd: "..", url, timeout: 180_000, reuseExistingServer: false },
});
