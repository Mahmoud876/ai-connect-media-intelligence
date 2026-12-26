import type { NextConfig } from "next";

// A local tool of its own. The application never builds or serves it.
const config: NextConfig = { poweredByHeader: false, devIndicators: false };
export default config;
