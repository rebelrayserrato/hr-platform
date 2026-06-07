import { recordAuditEvent } from "@/lib/acknowledgements";
import { getVersionContent } from "@/lib/policies";
import { requireAdmin } from "@/lib/rbac";
import { requestMeta } from "@/lib/request-meta";

// Byte-for-byte retrieval of an immutable policy version. RBAC + tenant scope:
// requireAdmin() resolves the caller's org and getVersionContent() runs through
// withOrg, so a version from another tenant is simply not found.
export const dynamic = "force-dynamic";

function sanitizeFilename(name: string): string {
  // Strip anything that could break the header / path; keep it a plain filename.
  return name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 200) || "policy.pdf";
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> },
) {
  const ctx = await requireAdmin();
  const { versionId } = await params;
  const version = await getVersionContent(ctx.organizationId, versionId);
  if (!version) return new Response("Not found", { status: 404 });

  // An admin retrieving the raw policy bytes is an EXPORT event (RAYAAAA-22).
  await recordAuditEvent(ctx.organizationId, {
    eventType: "EXPORT",
    actorEmail: ctx.email,
    policyVersionId: versionId,
    detail: "Downloaded policy version content",
    meta: await requestMeta(),
  });

  if (version.contentType === "PDF" && version.pdfData) {
    const filename = sanitizeFilename(version.pdfFilename ?? "policy.pdf");
    return new Response(Buffer.from(version.pdfData), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  return new Response(version.body ?? "", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
