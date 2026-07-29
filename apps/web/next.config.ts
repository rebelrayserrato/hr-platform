import type { NextConfig } from "next";

// The app is mounted behind the owner-gated nginx gateway at
// `https://rayserrsolutions.com/admin/axarium` (RAYAAAA-346). `basePath` makes
// Next serve every route, `/_next/*` asset, and API route under that prefix so
// nothing leaks to the domain root. It defaults to empty, so local dev and the
// standalone container keep serving at `/` unless BASE_PATH is set at build
// time.
//
// NOTE: `basePath` already prefixes the asset path — a separate `assetPrefix`
// is only needed when serving `/_next/*` from a different origin (CDN), which
// we do not. Client-side `fetch()` is NOT basePath-aware (only next/link,
// next/navigation and next/image are), so client code must prefix API calls
// with `NEXT_PUBLIC_BASE_PATH` via `apiPath()` in `@/lib/basePath`.
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Allow importing the workspace `@hr/db` package as source.
  transpilePackages: ["@hr/db"],
  // Emit a self-contained server bundle for the production Docker image
  // (see Dockerfile + docs/DEPLOY.md). Next traces only the files the server
  // needs, keeping the runtime image small.
  output: "standalone",
  basePath,
  // Expose the resolved basePath to client bundles so raw fetch() calls can be
  // prefixed. Inlined at build time.
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default nextConfig;
