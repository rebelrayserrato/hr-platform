import { signOut } from "@/auth";
import { requireSession } from "@/lib/session";

// Protected route example.
//
// Two layers guard this page: the middleware redirects unauthenticated visitors
// to /signin (edge), and `requireSession()` re-checks server-side. It renders
// the org context that Auth.js resolved from the user's Membership records at
// sign-in — the same `activeOrgId` that `getActiveOrgId()` feeds into `withOrg`.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const activeMembership = session.memberships.find(
    (m) => m.organizationId === session.activeOrgId,
  );

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 640 }}>
      <h1>Dashboard</h1>
      <p>
        Signed in as <strong>{session.user.email}</strong> (user id{" "}
        <code>{session.user.id}</code>).
      </p>

      <h2>Active organization</h2>
      {activeMembership ? (
        <p>
          <strong>{activeMembership.organizationName}</strong>{" "}
          (<code>{activeMembership.organizationSlug}</code>) — role{" "}
          <strong>{activeMembership.role}</strong>
        </p>
      ) : (
        <p>This user has no organization memberships.</p>
      )}

      {session.memberships.length > 1 ? (
        <>
          <h2>All memberships</h2>
          <ul>
            {session.memberships.map((m) => (
              <li key={m.organizationId}>
                {m.organizationName} (<code>{m.organizationSlug}</code>) —{" "}
                {m.role}
                {m.organizationId === session.activeOrgId ? " · active" : ""}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/signin" });
        }}
        style={{ marginTop: "2rem" }}
      >
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
