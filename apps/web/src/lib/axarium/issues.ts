// Issue service. Issues are company-scoped; identifiers are minted per company
// from `AxCompany.issueSeq` (e.g. `AXR-1042`). Referenced entities (assignee,
// parent) are validated to belong to the same company.
import type { AxIssuePriority, AxIssueStatus, Prisma } from "@hr/db";

import type { AxPrincipal } from "./authz";
import { requireAgentInCompany, requireIssueInCompany } from "./authz";
import type { AxDb, AxTx } from "./client";
import { ConflictError, ForbiddenError, ValidationError } from "./errors";
import type { CreateIssueInput, UpdateIssueInput } from "./validation";

// ---------------------------------------------------------------------------
// Status machine
// ---------------------------------------------------------------------------
//
//   backlog → todo → in_progress → in_review → done
//   in_progress → blocked
//   blocked → in_progress
//   any → cancelled
//
// A transition to the SAME status is a no-op and always allowed. Any other
// edge not listed here is rejected with 422 "Invalid status transition".
const TRANSITIONS: Record<AxIssueStatus, AxIssueStatus[]> = {
  backlog: ["todo", "cancelled"],
  todo: ["in_progress", "cancelled"],
  in_progress: ["in_review", "blocked", "cancelled"],
  in_review: ["done", "cancelled"],
  blocked: ["in_progress", "cancelled"],
  done: ["cancelled"],
  cancelled: [],
};

/** True when `next` is a legal transition from `from` (same status allowed). */
export function isValidTransition(
  from: AxIssueStatus,
  next: AxIssueStatus,
): boolean {
  return from === next || TRANSITIONS[from].includes(next);
}

export interface ListIssuesFilter {
  /** Single status or a set (OR-matched). */
  status?: AxIssueStatus | AxIssueStatus[];
  assigneeAgentId?: string;
  projectId?: string;
  priority?: AxIssuePriority | AxIssuePriority[];
  /** Case-insensitive substring match against the title. */
  search?: string;
  parentIssueId?: string;
}

export interface QueryIssuesFilter extends ListIssuesFilter {
  limit?: number;
  /** Opaque cursor — the id of the last item from the previous page. */
  cursor?: string;
  sort?: "createdAt" | "updatedAt" | "priority";
}

function asArray<T>(v: T | T[] | undefined): T[] | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v : [v];
}

// A single value emits a scalar `where` (e.g. `status: "todo"`); a set emits
// `{ in: [...] }`. Keeping the scalar form for the common single-value case
// avoids needlessly wrapping and matches the Phase 0 query shape.
function eqOrIn<T>(v: T | T[] | undefined): T | { in: T[] } | undefined {
  const arr = asArray(v);
  if (!arr || arr.length === 0) return undefined;
  return arr.length === 1 ? arr[0] : { in: arr };
}

function buildWhere(
  companyId: string,
  filter: ListIssuesFilter,
): Prisma.AxIssueWhereInput {
  const status = eqOrIn(filter.status);
  const priority = eqOrIn(filter.priority);
  return {
    companyId,
    ...(status !== undefined ? { status } : {}),
    ...(priority !== undefined ? { priority } : {}),
    ...(filter.assigneeAgentId
      ? { assigneeAgentId: filter.assigneeAgentId }
      : {}),
    ...(filter.projectId ? { projectId: filter.projectId } : {}),
    ...(filter.parentIssueId ? { parentIssueId: filter.parentIssueId } : {}),
    ...(filter.search
      ? { title: { contains: filter.search, mode: "insensitive" } }
      : {}),
  };
}

/**
 * List issues as a plain array (used by RSC pages that render everything).
 * Ordered newest-first. Backwards compatible with the Phase 0 signature.
 */
export function listIssues(
  db: AxDb,
  companyId: string,
  filter: ListIssuesFilter = {},
) {
  return db.axIssue.findMany({
    where: buildWhere(companyId, filter),
    orderBy: { createdAt: "desc" },
  });
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

/**
 * Paginated issue query for the HTTP list endpoint. Returns `{ items,
 * nextCursor, total }`; `nextCursor` is the id to pass as `cursor` for the
 * next page, or null when the last page has been returned.
 */
export async function queryIssues(
  db: AxDb,
  companyId: string,
  filter: QueryIssuesFilter = {},
) {
  const where = buildWhere(companyId, filter);
  const take = Math.min(Math.max(filter.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  const sortField = filter.sort ?? "updatedAt";
  const orderBy: Prisma.AxIssueOrderByWithRelationInput =
    sortField === "priority"
      ? { priority: "asc" } // enum declared critical→low, so asc = most urgent
      : { [sortField]: "desc" };

  const [total, rows] = await Promise.all([
    db.axIssue.count({ where }),
    db.axIssue.findMany({
      where,
      orderBy: [orderBy, { id: "desc" }],
      take: take + 1,
      ...(filter.cursor ? { cursor: { id: filter.cursor }, skip: 1 } : {}),
    }),
  ]);

  const items = rows.slice(0, take);
  const nextCursor = rows.length > take ? items[items.length - 1]!.id : null;
  return { items, nextCursor, total };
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
  const current = await requireIssueInCompany(db, companyId, issueId);

  // Enforce the status machine: only legal transitions are accepted.
  if (
    input.status !== undefined &&
    !isValidTransition(current.status, input.status)
  ) {
    throw new ValidationError("Invalid status transition");
  }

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
  // Timestamp bookkeeping — only stamp on the transition INTO the state.
  if (input.status === "in_progress" && current.status !== "in_progress") {
    data.startedAt = new Date();
  }
  if (input.status === "done" && current.status !== "done") {
    data.completedAt = new Date();
  }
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

// ---------------------------------------------------------------------------
// Cooperative checkout lock
// ---------------------------------------------------------------------------

/**
 * Atomically check a task out to `agentId`. The conditional `updateMany`
 * only matches rows that are free OR already held by the same agent, so two
 * concurrent checkouts race on a single write: the loser matches nothing and
 * we reject with 409. Idempotent for the holding agent.
 */
export async function checkoutIssue(
  db: AxDb,
  companyId: string,
  issueId: string,
  agentId: string,
) {
  await requireIssueInCompany(db, companyId, issueId);
  await requireAgentInCompany(db, companyId, agentId);

  const res = await db.axIssue.updateMany({
    where: {
      id: issueId,
      companyId,
      OR: [{ checkedOutByAgentId: null }, { checkedOutByAgentId: agentId }],
    },
    data: { checkedOutByAgentId: agentId, checkedOutAt: new Date() },
  });
  if (res.count === 0) {
    throw new ConflictError("Task is already checked out by another agent");
  }
  return requireIssueInCompany(db, companyId, issueId);
}

/**
 * Release a task's checkout. The agent that holds it may check it in; a board
 * operator (a request without `agentId`) may force-release it. A different
 * agent is rejected with 403.
 */
export async function checkinIssue(
  db: AxDb,
  companyId: string,
  issueId: string,
  agentId?: string | null,
) {
  const issue = await requireIssueInCompany(db, companyId, issueId);
  if (
    agentId &&
    issue.checkedOutByAgentId &&
    issue.checkedOutByAgentId !== agentId
  ) {
    throw new ForbiddenError("Task is checked out by a different agent");
  }
  return db.axIssue.update({
    where: { id: issueId },
    data: { checkedOutByAgentId: null, checkedOutAt: null },
  });
}
