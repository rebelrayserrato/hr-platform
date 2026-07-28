// Comment service. Comments are scoped to an issue AND its company; the issue
// is first confirmed to belong to the company so a comment can never be created
// against or read from another company's issue.
import type { AxPrincipal } from "./authz";
import { requireIssueInCompany } from "./authz";
import type { AxDb } from "./client";
import { ForbiddenError, NotFoundError } from "./errors";
import type { CreateCommentInput, UpdateCommentInput } from "./validation";

export async function listComments(
  db: AxDb,
  companyId: string,
  issueId: string,
) {
  await requireIssueInCompany(db, companyId, issueId);
  return db.axComment.findMany({
    where: { companyId, issueId },
    orderBy: { createdAt: "asc" },
  });
}

export async function createComment(
  db: AxDb,
  companyId: string,
  issueId: string,
  principal: AxPrincipal,
  input: CreateCommentInput,
) {
  await requireIssueInCompany(db, companyId, issueId);
  return db.axComment.create({
    data: {
      companyId,
      issueId,
      authorType: "user",
      authorId: principal.userId,
      body: input.body,
    },
  });
}

/**
 * Load a comment that MUST belong to `companyId` AND `issueId`. Same
 * cross-company isolation guarantee as the issue guards: a comment from
 * another company/issue simply does not match.
 */
async function requireComment(
  db: AxDb,
  companyId: string,
  issueId: string,
  commentId: string,
) {
  const comment = await db.axComment.findFirst({
    where: { id: commentId, companyId, issueId },
  });
  if (!comment) throw new NotFoundError("Comment not found");
  return comment;
}

/**
 * Edit a comment's body and stamp `editedAt`. Only the human author of a
 * `user` comment may edit it; agent-authored comments are not user-editable.
 */
export async function editComment(
  db: AxDb,
  companyId: string,
  issueId: string,
  commentId: string,
  principal: AxPrincipal,
  input: UpdateCommentInput,
) {
  const comment = await requireComment(db, companyId, issueId, commentId);
  if (comment.authorType !== "user" || comment.authorId !== principal.userId) {
    throw new ForbiddenError("You can only edit your own comments");
  }
  return db.axComment.update({
    where: { id: commentId },
    data: { body: input.body, editedAt: new Date() },
  });
}

/**
 * Hard-delete a comment. Only the human author may delete their own comment.
 */
export async function deleteComment(
  db: AxDb,
  companyId: string,
  issueId: string,
  commentId: string,
  principal: AxPrincipal,
) {
  const comment = await requireComment(db, companyId, issueId, commentId);
  if (comment.authorType !== "user" || comment.authorId !== principal.userId) {
    throw new ForbiddenError("You can only delete your own comments");
  }
  await db.axComment.delete({ where: { id: commentId } });
  return { ok: true };
}
