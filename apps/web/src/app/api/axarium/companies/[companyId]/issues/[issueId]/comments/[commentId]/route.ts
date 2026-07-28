// /api/axarium/companies/[companyId]/issues/[issueId]/comments/[commentId]
// PATCH edits a comment body (stamps editedAt); DELETE removes it. Both are
// restricted to the human author of the comment.
import { prisma } from "@hr/db";

import { requireCompanyAccess } from "@/lib/axarium/authz";
import { deleteComment, editComment } from "@/lib/axarium/comments";
import { readJson, resolvePrincipal, runHandler } from "@/lib/axarium/http";
import { updateCommentSchema } from "@/lib/axarium/validation";

type Ctx = {
  params: Promise<{ companyId: string; issueId: string; commentId: string }>;
};

export function PATCH(req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId, commentId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    const input = updateCommentSchema.parse(await readJson(req));
    return editComment(prisma, companyId, issueId, commentId, principal, input);
  });
}

export function DELETE(_req: Request, { params }: Ctx) {
  return runHandler(async () => {
    const { companyId, issueId, commentId } = await params;
    const principal = await resolvePrincipal();
    await requireCompanyAccess(prisma, companyId, principal);
    return deleteComment(prisma, companyId, issueId, commentId, principal);
  });
}
