// /api/axarium/companies/[companyId]/issues — list / create issues.
// List filters: ?status=todo,in_progress (comma-separated) &priority= &search=
//   &assigneeAgentId= &projectId= &parentIssueId= &sort=updatedAt|createdAt|priority
//   &limit= &cursor=.  Response: { items, nextCursor, total }.
import type { AxIssuePriority, AxIssueStatus } from "@hr/db";
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createIssue, queryIssues } from "@/lib/axarium/issues";
import { createIssueSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string }> };

/** Split a comma-separated query param into a trimmed, non-empty array. */
function csv(v: string | null): string[] | undefined {
  if (!v) return undefined;
  const parts = v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length ? parts : undefined;
}

export function GET(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const q = new URL(req.url).searchParams;

    const sortParam = q.get("sort");
    const sort =
      sortParam === "createdAt" || sortParam === "priority"
        ? sortParam
        : sortParam === "updatedAt"
          ? "updatedAt"
          : undefined;
    const limitParam = Number(q.get("limit"));

    return queryIssues(prisma, companyId, {
      status: csv(q.get("status")) as AxIssueStatus[] | undefined,
      priority: csv(q.get("priority")) as AxIssuePriority[] | undefined,
      assigneeAgentId: q.get("assigneeAgentId") ?? undefined,
      projectId: q.get("projectId") ?? undefined,
      parentIssueId: q.get("parentIssueId") ?? undefined,
      search: q.get("search") ?? undefined,
      cursor: q.get("cursor") ?? undefined,
      limit: Number.isFinite(limitParam) && limitParam > 0 ? limitParam : undefined,
      sort,
    });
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
