import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.TEST_BUILD_DIR || ".next",
  typescript: { tsconfigPath: process.env.TEST_BUILD_DIR ? "tsconfig.test.json" : "tsconfig.json" },
  cacheComponents: true,
  partialPrefetching: true,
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
