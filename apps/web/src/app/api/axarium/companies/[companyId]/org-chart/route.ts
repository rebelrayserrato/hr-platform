// /api/axarium/companies/[companyId]/org-chart — the full reporting hierarchy
// as a forest of { id, name, title, status, adapterType, managerAgentId,
// directReports[] }. Company-isolated (see getOrgChart).
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { getOrgChart } from "@/lib/axarium/orgchart";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { tree: await getOrgChart(prisma, companyId) };
  });
}
