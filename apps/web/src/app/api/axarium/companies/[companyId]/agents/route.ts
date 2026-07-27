// /api/axarium/companies/[companyId]/agents — list / create agents.
import { prisma } from "@hr/db";

import { createAgent, listAgents } from "@/lib/axarium/agents";
import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createAgentSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { agents: await listAgents(prisma, companyId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createAgentSchema.parse(await readJson(req));
    return createAgent(prisma, companyId, input);
  });
}
