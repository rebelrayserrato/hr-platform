import Link from "next/link";
import { notFound } from "next/navigation";

import {
  getPolicyWithHistory,
  getVersionTargeting,
  type PolicyVersionMeta,
} from "@/lib/policies";
import { requireAdmin } from "@/lib/rbac";

import { PublishVersionForm, TargetAudienceForm } from "../PolicyForms";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return new Date(d).toISOString().slice(0, 10);
}

function audienceLabel(type: string, value: string | null) {
  if (type === "ALL") return "All employees";
  if (type === "DEPARTMENT") return `Department: ${value}`;
  return `Location: ${value}`;
}

export default async function PolicyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAdmin();
  const { id } = await params;
  const policy = await getPolicyWithHistory(ctx.organizationId, id);
  if (!policy) notFound();

  // Resolve current targeting for each version (few versions per policy).
  const targeting = await Promise.all(
    policy.versions.map(async (v: PolicyVersionMeta) => ({
      versionId: v.id,
      ...(await getVersionTargeting(ctx.organizationId, v.id)),
    })),
  );
  const targetingByVersion = new Map(targeting.map((t) => [t.versionId, t]));

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 1000, margin: "0 auto" }}>
      <header style={{ marginBottom: "1.5rem" }}>
        <Link href="/dashboard/policies">← Policies</Link>
        <h1 style={{ margin: "0.5rem 0 0.25rem" }}>{policy.name}</h1>
        <p style={{ color: "#4b5563", marginTop: 0 }}>
          {policy.versions.length} version(s) · published versions are immutable
        </p>
      </header>

      <section style={{ margin: "1.5rem 0" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Version history</h2>
        {policy.versions.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No versions yet.</p>
        ) : (
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
                <th style={{ padding: "0.5rem" }}>Version</th>
                <th style={{ padding: "0.5rem" }}>Type</th>
                <th style={{ padding: "0.5rem" }}>Effective</th>
                <th style={{ padding: "0.5rem" }}>Published</th>
                <th style={{ padding: "0.5rem" }}>Targeting</th>
                <th style={{ padding: "0.5rem" }}>Content</th>
              </tr>
            </thead>
            <tbody>
              {policy.versions.map((v: PolicyVersionMeta) => {
                const t = targetingByVersion.get(v.id);
                return (
                  <tr key={v.id} style={{ borderBottom: "1px solid #f3f4f6", verticalAlign: "top" }}>
                    <td style={{ padding: "0.5rem" }}>v{v.versionNumber}</td>
                    <td style={{ padding: "0.5rem" }}>
                      {v.contentType === "PDF" ? "PDF" : "Rich text"}
                    </td>
                    <td style={{ padding: "0.5rem" }}>{fmtDate(v.effectiveDate)}</td>
                    <td style={{ padding: "0.5rem" }}>
                      {fmtDate(v.publishedAt)}
                      {v.publishedBy ? (
                        <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>{v.publishedBy}</div>
                      ) : null}
                    </td>
                    <td style={{ padding: "0.5rem", fontSize: "0.85rem" }}>
                      {t && t.assignments.length > 0 ? (
                        <details>
                          <summary>
                            {t.employees.length} employee(s) ·{" "}
                            {t.assignments.length} rule(s)
                          </summary>
                          <ul style={{ margin: "0.25rem 0 0.5rem", paddingLeft: "1rem" }}>
                            {t.assignments.map((a) => (
                              <li key={a.id}>{audienceLabel(a.audienceType, a.audienceValue)}</li>
                            ))}
                          </ul>
                          <ul style={{ margin: 0, paddingLeft: "1rem", color: "#374151" }}>
                            {t.employees.map((e) => (
                              <li key={e.id}>
                                {e.firstName} {e.lastName} · {e.workEmail}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <span style={{ color: "#9ca3af" }}>Not targeted</span>
                      )}
                    </td>
                    <td style={{ padding: "0.5rem" }}>
                      <Link
                        href={`/dashboard/policies/${policy.id}/versions/${v.id}/download`}
                        prefetch={false}
                      >
                        {v.contentType === "PDF" ? (v.pdfFilename ?? "Download PDF") : "View text"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section style={{ display: "grid", gap: "2rem", gridTemplateColumns: "1fr 1fr", alignItems: "start", marginTop: "2rem" }}>
        <PublishVersionForm policyId={policy.id} />
        {policy.versions.length > 0 ? (
          <TargetAudienceForm
            policyId={policy.id}
            versions={policy.versions.map((v: PolicyVersionMeta) => ({
              id: v.id,
              versionNumber: v.versionNumber,
            }))}
          />
        ) : null}
      </section>
    </main>
  );
}
