import Link from "next/link";

import { signOut } from "@/auth";
import { listEmployees } from "@/lib/data";
import { requireAdmin } from "@/lib/rbac";

import { setStatusAction } from "./actions";
import { AddEmployeeForm, CsvImportForm } from "./RosterClient";

// Admin roster. RBAC: requireAdmin() redirects non-admins to /me. Tenant data is
// read on every request — never statically cached.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await requireAdmin();
  const employees = await listEmployees(ctx.organizationId);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 1000, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div>
          <h1 style={{ marginBottom: "0.25rem" }}>Employee roster</h1>
          <p style={{ color: "#4b5563", marginTop: 0 }}>
            {ctx.membership.organizationName} · signed in as {ctx.email} (admin)
          </p>
        </div>
        <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
          <Link href="/dashboard/onboarding">Onboarding</Link>
          <Link href="/dashboard/policies">Policies</Link>
          <Link href="/axarium" style={{ fontWeight: 500, color: "#111827" }}>Axarium ↗</Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/signin" });
            }}
          >
            <button type="submit">Sign out</button>
          </form>
        </div>
      </header>

      <section style={{ margin: "1.5rem 0" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Roster ({employees.length})</h2>
        {employees.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No employees yet. Add one or import a CSV below.</p>
        ) : (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
                <th style={{ padding: "0.5rem" }}>Name</th>
                <th style={{ padding: "0.5rem" }}>Work email</th>
                <th style={{ padding: "0.5rem" }}>Department</th>
                <th style={{ padding: "0.5rem" }}>Location</th>
                <th style={{ padding: "0.5rem" }}>Jurisdiction</th>
                <th style={{ padding: "0.5rem" }}>Status</th>
                <th style={{ padding: "0.5rem" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => {
                const active = e.employmentStatus === "ACTIVE";
                return (
                  <tr key={e.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                    <td style={{ padding: "0.5rem" }}>
                      {e.firstName} {e.lastName}
                    </td>
                    <td style={{ padding: "0.5rem" }}>{e.workEmail}</td>
                    <td style={{ padding: "0.5rem" }}>{e.department ?? "—"}</td>
                    <td style={{ padding: "0.5rem" }}>{e.location ?? "—"}</td>
                    <td style={{ padding: "0.5rem" }}>{e.jurisdiction ?? "—"}</td>
                    <td style={{ padding: "0.5rem" }}>
                      <span
                        style={{
                          fontSize: "0.8rem",
                          padding: "0.1rem 0.5rem",
                          borderRadius: 999,
                          background: active ? "#dcfce7" : "#fee2e2",
                          color: active ? "#166534" : "#991b1b",
                        }}
                      >
                        {active ? "Active" : "Terminated"}
                      </span>
                    </td>
                    <td style={{ padding: "0.5rem", display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <Link href={`/dashboard/employees/${e.id}`}>Edit</Link>
                      <form action={setStatusAction}>
                        <input type="hidden" name="employeeId" value={e.id} />
                        <input
                          type="hidden"
                          name="employmentStatus"
                          value={active ? "TERMINATED" : "ACTIVE"}
                        />
                        <button type="submit">
                          {active ? "Deactivate" : "Reactivate"}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section style={{ display: "grid", gap: "2rem", gridTemplateColumns: "1fr 1fr", alignItems: "start" }}>
        <AddEmployeeForm />
        <CsvImportForm />
      </section>
    </main>
  );
}
