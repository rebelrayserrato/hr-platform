// /api/axarium/companies/[companyId]/issues/[issueId] — get / update an issue.
// PATCH covers assignment (send `assigneeAgentId`, or null to unassign).
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { getIssue, updateIssue } from "@/lib/axarium/issues";
import { updateIssueSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; issueId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return getIssue(prisma, companyId, issueId);
  });
}

export function PATCH(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = updateIssueSchema.parse(await readJson(req));
    return updateIssue(prisma, companyId, issueId, input);
  });
}
