import { defineConfig } from "@playwright/test";

// The app allows 90 tool calls a minute per process. Each file gets its own server, so the files can
// run side by side without spending each other's allowance. Tests within a file run in order.
const files = { workspace: 3210, answers: 3209, reports: 3208 };
const address = (port: number) => `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  workers: 3,
  use: { colorScheme: "light", viewport: { width: 1440, height: 900 }, trace: "retain-on-failure" },
  projects: Object.entries(files).map(([name, port]) => ({
    name, testMatch: `${name}.spec.ts`, use: { baseURL: address(port) },
  })),
  webServer: Object.values(files).map(port => ({
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: address(port),
    reuseExistingServer: !process.env.CI,
  })),
});
