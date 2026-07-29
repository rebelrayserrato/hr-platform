import { redirect } from "next/navigation";

// The app is mounted at `/admin/axarium` behind the owner gateway (RAYAAAA-346),
// where Axarium is the whole product. Send the root straight to the Axarium
// entry point so the owner lands on their companies rather than a bare shell.
// `redirect` is basePath-aware, so this resolves under `/admin/axarium`.
export default function HomePage() {
  redirect("/axarium");
}
