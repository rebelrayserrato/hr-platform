// POST /api/axarium/companies/[companyId]/issues/[issueId]/checkin
// Release the cooperative lock. The holding agent may check in; a request
// without `agentId` is a board-operator force-release. 403 for a different
// agent.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { checkinIssue } from "@/lib/axarium/issues";
import { checkinSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; issueId: string }> };

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const { agentId } = checkinSchema.parse(await readJson(req));
    return checkinIssue(prisma, companyId, issueId, agentId);
  });
}
