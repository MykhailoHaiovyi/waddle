import type { NextConfig } from "next";

const config: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "avatars.githubusercontent.com" }, // GitHub avatars
    ],
  },
};

export default config;
