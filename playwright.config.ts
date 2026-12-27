import { defineConfig } from "@playwright/test";

// The app allows 90 tool calls a minute per process. Each file gets its own server, so the files can
// run side by side without spending each other's allowance. Tests within a file run in order.
const files = { workspace: 3210, answers: 3209, reports: 3208, recovery: 3206, firstuse: 3205, demo: 3204 };
// The evaluation page is a separate local site. Here it gets scripted answers and marks its results that way.
const evaluation = 3207;
const address = (port: number) => `http://127.0.0.1:${port}`;

export default defineConfig({
  workers: 4,
  use: { colorScheme: "light", viewport: { width: 1440, height: 900 }, trace: "retain-on-failure" },
  projects: Object.entries({ ...files, evaluation }).map(([name, port]) => ({
    name, testDir: name === "demo" ? "./demo" : "./e2e", testMatch: `${name}.spec.ts`, use: { baseURL: address(port) },
    // These tests make few tool calls, so they can share one allowance.
    fullyParallel: name === "firstuse",
  })),
  webServer: [...Object.values(files).map(port => ({
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: address(port),
    reuseExistingServer: !process.env.CI,
  })), {
    command: `npm run eval:build && npx next start evals/site --hostname 127.0.0.1 --port ${evaluation}`,
    url: address(evaluation),
    env: { EVAL_SCRIPTED: "1", EVAL_RUNS_DIR: "test-results/eval-runs" },
    timeout: 180_000,
    // A server without these settings would write scripted answers into evals/runs.
    reuseExistingServer: false,
  }],
});
