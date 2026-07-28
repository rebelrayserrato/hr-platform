// POST /api/axarium/companies/[companyId]/issues/[issueId]/checkout
// Atomically claim the cooperative lock for `agentId`. 409 if another agent
// already holds it.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { checkoutIssue } from "@/lib/axarium/issues";
import { checkoutSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; issueId: string }> };

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const { agentId } = checkoutSchema.parse(await readJson(req));
    return checkoutIssue(prisma, companyId, issueId, agentId);
  });
}
