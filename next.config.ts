import type { NextConfig } from "next";

const config: NextConfig = {
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  devIndicators: false,
  // This repository has its own AGENTS.md. Without this, `next dev` writes into it.
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default config;
