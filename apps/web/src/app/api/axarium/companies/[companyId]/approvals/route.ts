// /api/axarium/companies/[companyId]/approvals — list approvals.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { listApprovals } from "@/lib/axarium/approvals";
import { resolvePrincipal, runHandler } from "@/lib/axarium/http";
import type { AxApprovalStatus } from "@hr/db";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    const status = url.searchParams.get("status") as AxApprovalStatus | null;
    return {
      approvals: await listApprovals(prisma, companyId, {
        status: status ?? undefined,
      }),
    };
  });
}
