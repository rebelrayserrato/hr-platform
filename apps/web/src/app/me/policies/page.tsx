import Link from "next/link";

import { listAssignedPolicies } from "@/lib/acknowledgements";
import { getEmployeeByEmail } from "@/lib/data";
import { requireOrgContext } from "@/lib/rbac";

// Employee-facing list of the policy versions targeted at the signed-in employee
// (RAYAAAA-22). Resolution is scoped to the employee's own org and audience, so
// they see exactly their assigned versions and no others.
export const dynamic = "force-dynamic";

export default async function MyPoliciesPage() {
  const ctx = await requireOrgContext();
  const employee = await getEmployeeByEmail(ctx.organizationId, ctx.email);
  const policies = employee
    ? await listAssignedPolicies(ctx.organizationId, employee)
    : [];

  const pending = policies.filter((p) => !p.acknowledgedAt).length;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 640, margin: "0 auto" }}>
      <p>
        <Link href="/me">← My record</Link>
      </p>
      <h1 style={{ marginBottom: "0.25rem" }}>Policies to review</h1>
      <p style={{ color: "#4b5563", marginTop: 0 }}>
        {ctx.membership.organizationName}
        {pending > 0 ? ` · ${pending} awaiting acknowledgement` : " · all caught up"}
      </p>

      {!employee ? (
        <p style={{ marginTop: "1rem", color: "#6b7280" }}>
          No employee record is linked to your email yet. Ask your admin to add
          you to the roster.
        </p>
      ) : policies.length === 0 ? (
        <p style={{ marginTop: "1rem", color: "#6b7280" }}>
          No policies are assigned to you right now.
        </p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.6rem", marginTop: "1.5rem" }}>
          {policies.map((p) => {
            const done = !!p.acknowledgedAt;
            return (
              <li
                key={p.versionId}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  padding: "0.9rem 1rem",
                  background: done ? "#f0fdf4" : "white",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "1rem",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{p.policyName}</div>
                  <div style={{ color: "#6b7280", fontSize: "0.85rem" }}>
                    Version {p.versionNumber} · effective{" "}
                    {p.effectiveDate.toISOString().slice(0, 10)}
                    {done
                      ? ` · acknowledged ${p.acknowledgedAt!.toISOString().slice(0, 10)}`
                      : ""}
                  </div>
                </div>
                <Link
                  href={`/me/policies/${p.versionId}`}
                  style={{
                    whiteSpace: "nowrap",
                    padding: "0.4rem 0.8rem",
                    borderRadius: 6,
                    border: "1px solid #d1d5db",
                    textDecoration: "none",
                    color: done ? "#15803d" : "#1d4ed8",
                  }}
                >
                  {done ? "View" : "Read & acknowledge →"}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
