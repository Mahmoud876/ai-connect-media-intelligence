import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

// The page runs from evals/site or from the repository.
function repository() {
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    if (existsSync(join(/*turbopackIgnore: true*/ dir, "evals", "hostile.json"))) return dir;
    if (dir === dirname(dir)) throw new Error("Start the evaluation page inside the repository");
  }
}
const git = (cwd: string, ...args: string[]) => {
  try {
    return execFileSync("git", ["-c", "safe.directory=*", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
};

export function version() {
  const root = repository();
  const changes = git(root, "status", "--porcelain", "--", "src");
  const runs = process.env.EVAL_RUNS_DIR ? join(/*turbopackIgnore: true*/ root, process.env.EVAL_RUNS_DIR) : join(/*turbopackIgnore: true*/ root, "evals", "runs");
  return {
    commit: git(root, "rev-parse", "--short", "HEAD") ?? "unknown",
    // The state of src/ itself. Uncommitted changes are named, because they cannot be found again later.
    code: (git(root, "rev-parse", "--short", "HEAD:src") ?? "unknown") + (changes ? "+changes" : ""),
    kind: process.env.EVAL_SCRIPTED === "1" ? "scripted" as const : "provider" as const,
    runs, reviews: join(/*turbopackIgnore: true*/ runs, "..", "reviews"),
  };
}
