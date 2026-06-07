import { getAssignedVersionContent } from "@/lib/acknowledgements";
import { getEmployeeByEmail } from "@/lib/data";
import { requireOrgContext } from "@/lib/rbac";

// Serves the inline content of an assigned policy version to the employee who is
// targeted by it (RAYAAAA-22). Gated by audience + tenant: getAssignedVersionContent
// returns null for any version not assigned to this employee, so it can never
// reach another tenant's or another employee's policy. The VIEW audit event is
// logged by the read page, not here, to avoid double-counting a single open.
export const dynamic = "force-dynamic";

function sanitizeFilename(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 200) || "policy.pdf";
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const ctx = await requireOrgContext();
  const employee = await getEmployeeByEmail(ctx.organizationId, ctx.email);
  if (!employee) return new Response("Not found", { status: 404 });

  const { versionId } = await params;
  const version = await getAssignedVersionContent(
    ctx.organizationId,
    employee,
    versionId,
  );
  if (!version) return new Response("Not found", { status: 404 });

  if (version.contentType === "PDF" && version.pdfData) {
    const filename = sanitizeFilename(version.pdfFilename ?? "policy.pdf");
    return new Response(Buffer.from(version.pdfData), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
      },
    });
  }

  return new Response(version.body ?? "", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
