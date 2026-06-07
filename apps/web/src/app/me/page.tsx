import Link from "next/link";

import { signOut } from "@/auth";
import { getEmployeeByEmail } from "@/lib/data";
import { requireOrgContext } from "@/lib/rbac";

// Employee self-service view (RAYAAAA-13: "an employee can authenticate and reach
// a page scoped to their own record only"). We resolve the employee row by the
// signed-in user's email within their active org — there is no way to address
// another employee's record from here, and admins see an "open roster" link.
export const dynamic = "force-dynamic";

export default async function MyRecordPage() {
  const ctx = await requireOrgContext();
  const me = await getEmployeeByEmail(ctx.organizationId, ctx.email);

  const row = (label: string, value: string | null | undefined) => (
    <tr style={{ borderBottom: "1px solid #f3f4f6" }}>
      <th style={{ textAlign: "left", padding: "0.4rem 1rem 0.4rem 0", color: "#6b7280", fontWeight: 500 }}>
        {label}
      </th>
      <td style={{ padding: "0.4rem 0" }}>{value && value.length > 0 ? value : "—"}</td>
    </tr>
  );

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 560, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1>My record</h1>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/signin" });
          }}
        >
          <button type="submit">Sign out</button>
        </form>
      </header>
      <p style={{ color: "#4b5563" }}>
        {ctx.membership.organizationName} · {ctx.email}
      </p>

      {me ? (
        <table style={{ borderCollapse: "collapse", marginTop: "1rem" }}>
          <tbody>
            {row("Name", `${me.firstName} ${me.lastName}`)}
            {row("Work email", me.workEmail)}
            {row(
              "Employment status",
              me.employmentStatus === "ACTIVE" ? "Active" : "Terminated",
            )}
            {row("Department", me.department)}
            {row("Location", me.location)}
            {row("Jurisdiction", me.jurisdiction)}
          </tbody>
        </table>
      ) : (
        <p style={{ marginTop: "1rem", color: "#6b7280" }}>
          No employee record is linked to your email yet. Ask your admin to add you
          to the roster.
        </p>
      )}

      <p style={{ marginTop: "1.5rem" }}>
        <Link href="/me/policies">Policies to review →</Link>
      </p>

      {ctx.membership.role === "ADMIN" ? (
        <p style={{ marginTop: "0.5rem" }}>
          <Link href="/dashboard">Open the admin roster →</Link>
        </p>
      ) : null}
    </main>
  );
}
