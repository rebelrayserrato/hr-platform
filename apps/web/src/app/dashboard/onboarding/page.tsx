import Link from "next/link";

import { requireAdmin } from "@/lib/rbac";
import { listEmployeesWithOnboarding } from "@/lib/onboarding-data";

import { ProgressBar } from "./ProgressBar";
import { StatusBadge } from "./StatusBadge";

// Admin onboarding tracker. Tenant data read on every request — never cached.
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const ctx = await requireAdmin();
  const rows = await listEmployeesWithOnboarding(ctx.organizationId);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 900, margin: "0 auto" }}>
      <p>
        <Link href="/dashboard">← Back to roster</Link>
      </p>
      <h1 style={{ marginBottom: "0.25rem" }}>Employee onboarding</h1>
      <p style={{ color: "#4b5563", marginTop: 0 }}>
        Each new hire gets a 6-item checklist. Status flips to{" "}
        <strong>Active</strong> when onboarding hits 100%.
      </p>

      <section style={{ marginTop: "1.5rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>New hires ({rows.length})</h2>
        {rows.length === 0 ? (
          <p style={{ color: "#6b7280" }}>
            No employees yet. Add one on the <Link href="/dashboard">roster</Link>.
          </p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
            {rows.map(({ employee, progress, state }) => (
              <li
                key={employee.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "1rem",
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  padding: "0.9rem 1.1rem",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <Link href={`/dashboard/onboarding/${employee.id}`} style={{ fontWeight: 600 }}>
                      {employee.firstName} {employee.lastName}
                    </Link>
                    <StatusBadge state={state} />
                  </div>
                  <div style={{ color: "#6b7280", fontSize: "0.85rem" }}>
                    {employee.department ?? "—"} · {employee.workEmail}
                  </div>
                </div>
                <ProgressBar progress={progress} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
