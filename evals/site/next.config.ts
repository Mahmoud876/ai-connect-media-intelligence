import type { NextConfig } from "next";

// A local tool of its own. The application never builds or serves it.
// The browser tests build into their own folder, so they never disturb a run that is under way.
const config: NextConfig = {
  poweredByHeader: false, devIndicators: false, distDir: process.env.EVAL_SCRIPTED === "1" ? ".next/scripted" : ".next",
};
export default config;
