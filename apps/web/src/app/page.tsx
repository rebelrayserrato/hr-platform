import { redirect } from "next/navigation";

// The app is served behind the owner gateway (RAYAAAA-346). Send the root to the
// HR dashboard entry point; `redirect` is basePath-aware, so it resolves under
// the configured base path. Unauthenticated callers are bounced to /signin by
// middleware.
export default function HomePage() {
  redirect("/dashboard");
}
