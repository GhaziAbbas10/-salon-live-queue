import type { NextConfig } from "next";

// Cache Components is intentionally off: every page in this app shows live,
// per-request queue data (see DECISIONS.md).
const nextConfig: NextConfig = {
  experimental: {
    // Logo uploads (max 1 MB file) go through a server action.
    serverActions: { bodySizeLimit: "2mb" },
  },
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
