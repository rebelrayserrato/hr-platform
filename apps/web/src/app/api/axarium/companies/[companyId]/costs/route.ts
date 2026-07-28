// /api/axarium/companies/[companyId]/costs — list cost events.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listCostEvents } from "@/lib/axarium/costs";
import { resolvePrincipal, runHandler } from "@/lib/axarium/http";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    const agentId = url.searchParams.get("agentId") ?? undefined;
    const since = url.searchParams.get("since");
    const until = url.searchParams.get("until");
    return {
      costs: await listCostEvents(prisma, companyId, {
        agentId,
        since: since ? new Date(since) : undefined,
        until: until ? new Date(until) : undefined,
        limit: 200,
      }),
    };
  });
}
