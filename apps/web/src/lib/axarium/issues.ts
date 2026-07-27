// Issue service. Issues are company-scoped; identifiers are minted per company
// from `AxCompany.issueSeq` (e.g. `AXR-1042`). Referenced entities (assignee,
// parent) are validated to belong to the same company.
import type { AxIssueStatus, Prisma } from "@hr/db";

import type { AxPrincipal } from "./authz";
import { requireAgentInCompany, requireIssueInCompany } from "./authz";
import type { AxDb, AxTx } from "./client";
import { ValidationError } from "./errors";
import type { CreateIssueInput, UpdateIssueInput } from "./validation";

export interface ListIssuesFilter {
  status?: AxIssueStatus;
  assigneeAgentId?: string;
}

export function listIssues(
  db: AxDb,
  companyId: string,
  filter: ListIssuesFilter = {},
) {
  return db.axIssue.findMany({
    where: {
      companyId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.assigneeAgentId
        ? { assigneeAgentId: filter.assigneeAgentId }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

export function getIssue(db: AxDb, companyId: string, issueId: string) {
  return requireIssueInCompany(db, companyId, issueId);
}

/** Mint the next company-scoped identifier atomically. */
async function nextIdentifier(db: AxTx, companyId: string): Promise<string> {
  const company = await db.axCompany.update({
    where: { id: companyId },
    data: { issueSeq: { increment: 1 } },
    select: { issuePrefix: true, issueSeq: true },
  });
  return `${company.issuePrefix}-${company.issueSeq}`;
}

export async function createIssue(
  db: AxDb,
  companyId: string,
  principal: AxPrincipal,
  input: CreateIssueInput,
) {
  if (input.assigneeAgentId) {
    await requireAgentInCompany(
      db,
      companyId,
      input.assigneeAgentId,
      "assignee",
    );
  }
  if (input.parentIssueId) {
    await requireIssueInCompany(db, companyId, input.parentIssueId, "parent");
  }

  return db.$transaction(async (tx) => {
    const identifier = await nextIdentifier(tx, companyId);
    return tx.axIssue.create({
      data: {
        companyId,
        identifier,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        assigneeAgentId: input.assigneeAgentId,
        projectId: input.projectId,
        goalId: input.goalId,
        parentIssueId: input.parentIssueId,
        dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
        creatorType: "user",
        creatorId: principal.userId,
        startedAt: input.status === "in_progress" ? new Date() : undefined,
        completedAt: input.status === "done" ? new Date() : undefined,
      },
    });
  });
}

export async function updateIssue(
  db: AxDb,
  companyId: string,
  issueId: string,
  input: UpdateIssueInput,
) {
  await requireIssueInCompany(db, companyId, issueId);

  if (input.assigneeAgentId !== undefined && input.assigneeAgentId !== null) {
    await requireAgentInCompany(
      db,
      companyId,
      input.assigneeAgentId,
      "assignee",
    );
  }
  if (input.parentIssueId !== undefined && input.parentIssueId !== null) {
    if (input.parentIssueId === issueId) {
      throw new ValidationError("An issue cannot be its own parent");
    }
    await requireIssueInCompany(db, companyId, input.parentIssueId, "parent");
  }

  const data: Prisma.AxIssueUpdateInput = {
    title: input.title,
    description: input.description,
    status: input.status,
    priority: input.priority,
    dueAt:
      input.dueAt === undefined
        ? undefined
        : input.dueAt === null
          ? null
          : new Date(input.dueAt),
  };
  if (input.status === "in_progress") data.startedAt = new Date();
  if (input.status === "done") data.completedAt = new Date();
  if (input.assigneeAgentId !== undefined) {
    data.assignee =
      input.assigneeAgentId === null
        ? { disconnect: true }
        : { connect: { id: input.assigneeAgentId } };
  }
  if (input.parentIssueId !== undefined) {
    data.parent =
      input.parentIssueId === null
        ? { disconnect: true }
        : { connect: { id: input.parentIssueId } };
  }

  return db.axIssue.update({ where: { id: issueId }, data });
}

/** Convenience wrapper for the assign action (assignee-only update). */
export function assignIssue(
  db: AxDb,
  companyId: string,
  issueId: string,
  assigneeAgentId: string | null,
) {
  return updateIssue(db, companyId, issueId, { assigneeAgentId });
}
