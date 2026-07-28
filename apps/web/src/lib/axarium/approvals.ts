// Approval service. Governed actions queue here for board review.
import { Prisma } from "@hr/db";
import type { AxApprovalStatus } from "@hr/db";

import type { AxPrincipal } from "./authz";
import type { AxDb } from "./client";
import { ForbiddenError, NotFoundError } from "./errors";

export interface ListApprovalsFilter {
  status?: AxApprovalStatus;
  limit?: number;
}

export function listApprovals(
  db: AxDb,
  companyId: string,
  filter: ListApprovalsFilter = {},
) {
  return db.axApproval.findMany({
    where: {
      companyId,
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: filter.limit ?? 50,
  });
}

export async function getApproval(
  db: AxDb,
  companyId: string,
  approvalId: string,
) {
  const approval = await db.axApproval.findFirst({
    where: { id: approvalId, companyId },
  });
  if (!approval) throw new NotFoundError(`Approval ${approvalId} not found`);
  return approval;
}

export async function decideApproval(
  db: AxDb,
  companyId: string,
  approvalId: string,
  principal: AxPrincipal,
  decision: "approved" | "rejected",
  note?: string,
) {
  const approval = await db.axApproval.findFirst({
    where: { id: approvalId, companyId },
  });
  if (!approval) throw new NotFoundError(`Approval ${approvalId} not found`);
  if (approval.status !== "pending") {
    throw new ForbiddenError(
      `Approval is already ${approval.status} and cannot be changed`,
    );
  }
  return db.axApproval.update({
    where: { id: approvalId },
    data: {
      status: decision,
      decidedByType: "user",
      decidedById: principal.userId,
      decidedAt: new Date(),
      ...(note !== undefined ? { summary: note } : {}),
    },
  });
}

export interface CreateApprovalInput {
  type: string;
  title: string;
  summary?: string;
  requestedByType?: "agent" | "user" | "system";
  requestedById?: string;
  payload?: Record<string, unknown>;
}

export function createApproval(
  db: AxDb,
  companyId: string,
  input: CreateApprovalInput,
) {
  return db.axApproval.create({
    data: {
      companyId,
      type: input.type,
      title: input.title,
      summary: input.summary,
      requestedByType: input.requestedByType ?? "system",
      requestedById: input.requestedById,
      payload: input.payload as Prisma.InputJsonValue | undefined,
      status: "pending",
    },
  });
}
