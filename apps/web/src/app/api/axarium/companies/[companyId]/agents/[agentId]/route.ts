// /api/axarium/companies/[companyId]/agents/[agentId] — get / update an agent
// (PATCH also drives reporting-line changes, cycle-checked in the service).
import { prisma } from "@hr/db";

import { getAgentDetail, updateAgent } from "@/lib/axarium/agents";
import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { updateAgentSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; agentId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, agentId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    // Enriched with directReports count, currentPeriodCost and budgetAmount.
    return getAgentDetail(prisma, companyId, agentId);
  });
}

export function PATCH(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, agentId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = updateAgentSchema.parse(await readJson(req));
    return updateAgent(prisma, companyId, agentId, input);
  });
}
