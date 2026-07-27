// /api/axarium/companies/[companyId]/issues — list / create issues.
// Optional filters: ?status=&assigneeAgentId=.
import type { AxIssueStatus } from "@hr/db";
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createIssue, listIssues } from "@/lib/axarium/issues";
import { createIssueSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const url = new URL(req.url);
    return {
      issues: await listIssues(prisma, companyId, {
        status: (url.searchParams.get("status") as AxIssueStatus) ?? undefined,
        assigneeAgentId: url.searchParams.get("assigneeAgentId") ?? undefined,
      }),
    };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createIssueSchema.parse(await readJson(req));
    return createIssue(prisma, companyId, principal, input);
  });
}
