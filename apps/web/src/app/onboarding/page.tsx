import Link from "next/link";

import { listEmployeesWithProgress } from "@/lib/data";
import { getActiveOrgId } from "@/lib/org";

import { AddEmployeeForm } from "./AddEmployeeForm";
import { ProgressBar } from "./ProgressBar";

// Reads tenant data on every request — never statically rendered/cached.
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const organizationId = await getActiveOrgId();

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 900, margin: "0 auto" }}>
      <h1 style={{ marginBottom: "0.25rem" }}>Employee Onboarding</h1>
      <p style={{ color: "#4b5563", marginTop: 0 }}>
        Track each new hire&apos;s onboarding checklist to completion.
      </p>

      {organizationId ? (
        <Loaded organizationId={organizationId} />
      ) : (
        <NoOrgNotice />
      )}
    </main>
  );
}

async function Loaded({ organizationId }: { organizationId: string }) {
  const rows = await listEmployeesWithProgress(organizationId);

  return (
    <>
      <section style={{ margin: "2rem 0" }}>
        <AddEmployeeForm />
      </section>

      <section>
        <h2 style={{ fontSize: "1.1rem" }}>New hires ({rows.length})</h2>
        {rows.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No employees yet. Add your first new hire above.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
            {rows.map(({ employee, progress }) => (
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
                  <Link href={`/onboarding/${employee.id}`} style={{ fontWeight: 600 }}>
                    {employee.firstName} {employee.lastName}
                  </Link>
                  <div style={{ color: "#6b7280", fontSize: "0.85rem" }}>
                    {employee.title ?? "—"} · {employee.workEmail}
                  </div>
                </div>
                <ProgressBar progress={progress} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function NoOrgNotice() {
  return (
    <div style={{ marginTop: "2rem", padding: "1rem 1.25rem", border: "1px solid #fcd34d", background: "#fffbeb", borderRadius: 8 }}>
      <strong>No active organization.</strong>
      <p style={{ marginBottom: 0 }}>
        Auth is not wired yet (v0). Seed a demo tenant with{" "}
        <code>npm run -w @hr/db seed</code> and set <code>DEMO_ORG_ID</code> in
        your <code>.env</code>, or send an <code>x-org-id</code> header.
      </p>
    </div>
  );
}
