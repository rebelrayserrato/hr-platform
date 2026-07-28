// /api/axarium/companies/[companyId]/issues/[issueId]/comments — list / create.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { createComment, listComments } from "@/lib/axarium/comments";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { createCommentSchema } from "@/lib/axarium/validation";

type Ctx = { params: Promise<{ companyId: string; issueId: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return { comments: await listComments(prisma, companyId, issueId) };
  });
}

export function POST(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = createCommentSchema.parse(await readJson(req));
    return createComment(prisma, companyId, issueId, principal, input);
  });
}
