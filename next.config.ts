import type { NextConfig } from "next";

const config: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "avatars.githubusercontent.com" }, // GitHub avatars
      { hostname: "lh3.googleusercontent.com" }, // Google avatars
    ],
  },
};

export default config;
