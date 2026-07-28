// /api/axarium/companies/[companyId]/agents/[agentId]/runs — list / create the
// runs for a specific agent. Creation enforces the agent run preconditions
// (status / budget / concurrency) inside the service.
import { prisma } from "@hr/db";

import { requireAgentInCompany, requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createRun, listRuns } from "@/lib/axarium/runs";
import { createRunSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; agentId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, agentId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    await requireAgentInCompany(prisma, companyId, agentId);
    return { runs: await listRuns(prisma, companyId, { agentId }) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, agentId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    // The path agent wins over any agentId in the body.
    const input = createRunSchema.parse(await readJson(req));
    return createRun(prisma, companyId, { ...input, agentId });
  });
}
