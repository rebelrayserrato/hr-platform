// /api/axarium/companies/[companyId]/runs — list / create runs.
import type { AxRunStatus } from "@hr/db";
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { createRun, listRuns } from "@/lib/axarium/runs";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createRunSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    const agentId = url.searchParams.get("agentId") ?? undefined;
    const issueId = url.searchParams.get("issueId") ?? undefined;
    const status = url.searchParams.get("status") ?? undefined;
    return {
      runs: await listRuns(prisma, companyId, {
        agentId,
        issueId,
        status: status as AxRunStatus | undefined,
        limit: 50,
      }),
    };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createRunSchema.parse(await readJson(req));
    return createRun(prisma, companyId, input);
  });
}
