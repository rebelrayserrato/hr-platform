import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Allow importing the workspace `@hr/db` package as source.
  transpilePackages: ["@hr/db"],
  // Emit a self-contained server bundle for the production Docker image
  // (see Dockerfile + docs/DEPLOY.md). Next traces only the files the server
  // needs, keeping the runtime image small.
  output: "standalone",
};

export default nextConfig;
