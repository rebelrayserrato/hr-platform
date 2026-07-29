// Client-safe helper for building URLs that respect the Next.js `basePath`.
//
// `next/link`, `next/navigation` and `next/image` automatically prepend
// `basePath`, but a raw `fetch("/api/...")` in a client component does NOT — it
// would hit the domain root and, behind the `/admin/axarium` gateway, leak out
// of the mounted app. Route every client-side absolute-path fetch through
// `apiPath()` so it stays under the basePath.
//
// `NEXT_PUBLIC_BASE_PATH` is inlined at build time from `next.config.ts`.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefix an absolute app path (leading slash) with the configured basePath. */
export function apiPath(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error(`apiPath expects an absolute path, got: ${path}`);
  }
  return `${BASE_PATH}${path}`;
}
