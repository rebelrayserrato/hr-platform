// Comment service. Comments are scoped to an issue AND its company; the issue
// is first confirmed to belong to the company so a comment can never be created
// against or read from another company's issue.
import type { AxPrincipal } from "./authz";
import { requireIssueInCompany } from "./authz";
import type { AxDb } from "./client";
import type { CreateCommentInput } from "./validation";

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
