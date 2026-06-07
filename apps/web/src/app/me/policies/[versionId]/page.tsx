import Link from "next/link";
import { notFound } from "next/navigation";

import { getAssignedVersionToRead } from "@/lib/acknowledgements";
import { getEmployeeByEmail } from "@/lib/data";
import { requireOrgContext } from "@/lib/rbac";
import { requestMeta } from "@/lib/request-meta";

import { AcknowledgeForm } from "./AcknowledgeForm";

// Read one assigned policy version and acknowledge it (RAYAAAA-22). Opening this
// page logs a VIEW; the acknowledgement is captured only via the form below, so
// a view alone never completes the onboarding item. Access is gated to versions
// targeted at the signed-in employee in their own org.
export const dynamic = "force-dynamic";

export default async function ReadPolicyPage({
  params,
}: {
  params: Promise<{ versionId: string }>;
}) {
  const ctx = await requireOrgContext();
  const { versionId } = await params;
  const employee = await getEmployeeByEmail(ctx.organizationId, ctx.email);
  if (!employee) notFound();

  const readable = await getAssignedVersionToRead(
    ctx.organizationId,
    employee,
    versionId,
    await requestMeta(),
    ctx.email,
  );
  if (!readable) notFound();

  const { version, policyName, acknowledgedAt } = readable;

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2.5rem", maxWidth: 720, margin: "0 auto" }}>
      <p>
        <Link href="/me/policies">← Policies to review</Link>
      </p>
      <h1 style={{ marginBottom: "0.25rem" }}>{policyName}</h1>
      <p style={{ color: "#4b5563", marginTop: 0 }}>
        Version {version.versionNumber} · effective{" "}
        {version.effectiveDate.toISOString().slice(0, 10)}
      </p>

      <section
        style={{
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: "1.25rem",
          margin: "1.25rem 0",
          background: "#fafafa",
        }}
      >
        {version.contentType === "RICH_TEXT" ? (
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
            {version.body}
          </div>
        ) : (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <iframe
              title={`${policyName} v${version.versionNumber}`}
              src={`/me/policies/${version.id}/content`}
              style={{ width: "100%", height: 480, border: "1px solid #d1d5db", borderRadius: 6 }}
            />
            <a href={`/me/policies/${version.id}/content`} target="_blank" rel="noreferrer">
              Open the PDF in a new tab ↗
            </a>
          </div>
        )}
      </section>

      {acknowledgedAt ? (
        <p
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: 8,
            padding: "1rem",
            color: "#15803d",
          }}
        >
          ✓ You acknowledged this version on{" "}
          {acknowledgedAt.toISOString().slice(0, 10)}.
        </p>
      ) : (
        <AcknowledgeForm
          versionId={version.id}
          defaultName={`${employee.firstName} ${employee.lastName}`.trim()}
        />
      )}
    </main>
  );
}
