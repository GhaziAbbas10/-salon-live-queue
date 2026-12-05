import type { NextConfig } from "next";

// Cache Components is intentionally off: every page in this app shows live,
// per-request queue data (see DECISIONS.md).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
