// /api/axarium/companies/[companyId]/runs/[runId] — get / update a run.
import type { AxRunStatus } from "@hr/db";
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { getRun, updateRun } from "@/lib/axarium/runs";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { updateRunSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; runId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, runId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return getRun(prisma, companyId, runId);
  });
}

export function PATCH(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, runId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = updateRunSchema.parse(await readJson(req));
    return updateRun(prisma, companyId, runId, input as { status?: AxRunStatus; error?: string | null });
  });
}
