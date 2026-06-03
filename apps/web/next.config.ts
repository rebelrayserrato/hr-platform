import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Allow importing the workspace `@hr/db` package as source.
  transpilePackages: ["@hr/db"],
};

export default nextConfig;
