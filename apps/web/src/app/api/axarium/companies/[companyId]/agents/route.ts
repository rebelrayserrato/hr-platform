// /api/axarium/companies/[companyId]/agents — list / create agents.
import { prisma } from "@hr/db";

import { createAgent, listAgents } from "@/lib/axarium/agents";
import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import {
  createAgentSchema,
  listAgentsQuerySchema,
} from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    const query = listAgentsQuerySchema.parse({
      status: url.searchParams.get("status") ?? undefined,
      managerId: url.searchParams.get("managerId") ?? undefined,
      search: url.searchParams.get("search") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
      cursor: url.searchParams.get("cursor") ?? undefined,
    });
    const agents = await listAgents(prisma, companyId, query);
    // Derive a cursor for the next page when a full limited page was returned.
    const nextCursor =
      query.limit && agents.length === query.limit
        ? agents[agents.length - 1]!.id
        : null;
    return { agents, nextCursor };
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
