// /api/axarium/companies/[companyId]/approvals/[approvalId] — get / decide.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { getApproval, decideApproval } from "@/lib/axarium/approvals";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { decideApprovalSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; approvalId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, approvalId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return getApproval(prisma, companyId, approvalId);
  });
}

export function PATCH(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, approvalId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const { decision, note } = decideApprovalSchema.parse(await readJson(req));
    return decideApproval(prisma, companyId, approvalId, principal, decision, note);
  });
}
