import type { NextConfig } from "next";

const config: NextConfig = {
  // Stop `next dev` from writing managed agent blocks into AGENTS.md
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    remotePatterns: [
      { hostname: "avatars.githubusercontent.com" }, // GitHub avatars
      { hostname: "lh3.googleusercontent.com" }, // Google avatars
    ],
  },
};

export default config;
