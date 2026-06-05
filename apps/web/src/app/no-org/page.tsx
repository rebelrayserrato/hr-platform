import Link from "next/link";

import { signOut } from "@/auth";
import { requireSession } from "@/lib/session";

// Shown when a signed-in user belongs to no organization (e.g. their identity
// exists but no membership was provisioned). Keeps protected pages from crashing
// on a missing tenant context.
export const dynamic = "force-dynamic";

export default async function NoOrgPage() {
  await requireSession();
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 480 }}>
      <h1>No organization yet</h1>
      <p>
        Your account isn&apos;t a member of any organization. Create one, or ask an
        existing admin to add you.
      </p>
      <p>
        <Link href="/signup">Create an organization →</Link>
      </p>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/signin" });
        }}
        style={{ marginTop: "1.5rem" }}
      >
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
