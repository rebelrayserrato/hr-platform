import Link from "next/link";

import { listPolicies } from "@/lib/policies";
import { requireAdmin } from "@/lib/rbac";

import { CreatePolicyForm } from "./PolicyForms";

// Admin policy list. RBAC: requireAdmin() redirects non-admins to /me. Tenant
// data is read on every request — never statically cached.
export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Date(d).toISOString().slice(0, 10);
}

export default async function PoliciesPage() {
  const ctx = await requireAdmin();
  const policies = await listPolicies(ctx.organizationId);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 1000, margin: "0 auto" }}>
      <header style={{ marginBottom: "1.5rem" }}>
        <Link href="/dashboard">← Roster</Link>
        <h1 style={{ margin: "0.5rem 0 0.25rem" }}>Policies</h1>
        <p style={{ color: "#4b5563", marginTop: 0 }}>
          {ctx.membership.organizationName} · canonical, versioned policy documents
        </p>
      </header>

      <section style={{ margin: "1.5rem 0" }}>
        <h2 style={{ fontSize: "1.1rem" }}>All policies ({policies.length})</h2>
        {policies.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No policies yet. Create one below.</p>
        ) : (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
                <th style={{ padding: "0.5rem" }}>Policy</th>
                <th style={{ padding: "0.5rem" }}>Versions</th>
                <th style={{ padding: "0.5rem" }}>Latest</th>
                <th style={{ padding: "0.5rem" }}>Effective</th>
                <th style={{ padding: "0.5rem" }}></th>
              </tr>
            </thead>
            <tbody>
              {policies.map((p) => (
                <tr key={p.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={{ padding: "0.5rem" }}>{p.name}</td>
                  <td style={{ padding: "0.5rem" }}>{p.versionCount}</td>
                  <td style={{ padding: "0.5rem" }}>
                    {p.latestVersion ? `v${p.latestVersion.versionNumber}` : "—"}
                  </td>
                  <td style={{ padding: "0.5rem" }}>
                    {p.latestVersion ? fmtDate(p.latestVersion.effectiveDate) : "—"}
                  </td>
                  <td style={{ padding: "0.5rem" }}>
                    <Link href={`/dashboard/policies/${p.id}`}>History & targeting</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section style={{ marginTop: "2rem" }}>
        <CreatePolicyForm />
      </section>
    </main>
  );
}
