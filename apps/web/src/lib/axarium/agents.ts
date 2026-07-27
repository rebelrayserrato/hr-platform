// Agent service. Every query is company-scoped, and reporting-line changes are
// validated to (a) reference a manager in the same company and (b) never create
// a cycle (parent spec rule 7).
import { Prisma } from "@hr/db";

import { requireAgentInCompany } from "./authz";
import type { AxDb } from "./client";
import { ConflictError, ValidationError } from "./errors";
import { currentPeriodStart } from "./period";
import type {
  CreateAgentInput,
  ListAgentsQueryInput,
  UpdateAgentInput,
} from "./validation";

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

/**
 * List agents in a company, optionally filtered by `status` / `managerId` /
 * `search` (name or title, case-insensitive) and cursor-paginated by id.
 * Returns a plain array so server components can consume it directly; the API
 * route derives `nextCursor` from the length when it needs pagination.
 */
export function listAgents(
  db: AxDb,
  companyId: string,
  query: ListAgentsQueryInput = {},
) {
  const { status, managerId, search, limit, cursor } = query;
  const where: Prisma.AxAgentWhereInput = { companyId };
  if (status) where.status = status;
  if (managerId) where.managerAgentId = managerId;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { title: { contains: search, mode: "insensitive" } },
    ];
  }

  return db.axAgent.findMany({
    where,
    orderBy: { createdAt: "asc" },
    ...(limit ? { take: limit } : {}),
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
}

export function getAgent(db: AxDb, companyId: string, agentId: string) {
  return requireAgentInCompany(db, companyId, agentId);
}

/**
 * Agent with computed fields for the detail page: number of direct reports and
 * spend so far this billing period (compared against `budgetAmount`). All
 * aggregates are company-scoped.
 */
export async function getAgentDetail(
  db: AxDb,
  companyId: string,
  agentId: string,
) {
  const agent = await requireAgentInCompany(db, companyId, agentId);
  const [directReports, costAgg] = await Promise.all([
    db.axAgent.count({ where: { companyId, managerAgentId: agentId } }),
    db.axCostEvent.aggregate({
      where: { companyId, agentId, createdAt: { gte: currentPeriodStart() } },
      _sum: { amount: true },
    }),
  ]);
  return {
    ...agent,
    directReports,
    currentPeriodCost: costAgg._sum.amount ?? new Prisma.Decimal(0),
    budgetAmount: agent.monthlyBudget,
  };
}

// Allowed status transitions. `terminated` is terminal; everything else may be
// terminated, and the operational states move between active/paused/idle per
// the issue (active <-> paused, resume from budget_paused/error, activate a
// draft). A no-op (same status) is always allowed.
const STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ["active", "terminated"],
  active: ["paused", "idle", "budget_paused", "error", "terminated"],
  idle: ["active", "paused", "terminated"],
  paused: ["active", "terminated"],
  budget_paused: ["active", "paused", "terminated"],
  error: ["active", "paused", "terminated"],
  terminated: [],
};

function assertStatusTransition(from: string, to: string): void {
  if (from === to) return;
  if (!(STATUS_TRANSITIONS[from] ?? []).includes(to)) {
    throw new ValidationError(`Invalid status transition: ${from} -> ${to}`);
  }
}

/**
 * Walk up the reporting chain starting at `startManagerId`. If we ever reach
 * `agentId`, assigning that manager would create a cycle. All hops are
 * company-scoped, so the walk cannot cross into another company. A depth guard
 * bounds the walk against a pre-existing (corrupt) cycle.
 */
async function wouldCreateCycle(
  db: AxDb,
  companyId: string,
  agentId: string,
  startManagerId: string,
): Promise<boolean> {
  let cursor: string | null = startManagerId;
  let hops = 0;
  while (cursor) {
    if (cursor === agentId) return true;
    if (hops++ > 1000) return true;
    const node: { managerAgentId: string | null } | null =
      await db.axAgent.findFirst({
        where: { id: cursor, companyId },
        select: { managerAgentId: true },
      });
    if (!node) break;
    cursor = node.managerAgentId;
  }
  return false;
}

export async function createAgent(
  db: AxDb,
  companyId: string,
  input: CreateAgentInput,
) {
  if (input.managerAgentId) {
    await requireAgentInCompany(db, companyId, input.managerAgentId, "manager");
  }
  try {
    return await db.axAgent.create({
      data: {
        companyId,
        name: input.name,
        slug: input.slug,
        title: input.title,
        description: input.description,
        responsibilities: input.responsibilities,
        status: input.status,
        managerAgentId: input.managerAgentId,
        adapterType: input.adapterType,
        adapterConfig: input.adapterConfig as Prisma.InputJsonValue | undefined,
        monthlyBudget: input.monthlyBudget,
        currency: input.currency,
        concurrencyLimit: input.concurrencyLimit,
        heartbeatEnabled: input.heartbeatEnabled,
        heartbeatSchedule: input.heartbeatSchedule,
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new ConflictError("slug is already in use in this company");
    }
    throw err;
  }
}

export async function updateAgent(
  db: AxDb,
  companyId: string,
  agentId: string,
  input: UpdateAgentInput,
) {
  // Load (and company-scope) the target first.
  const current = await requireAgentInCompany(db, companyId, agentId);

  // Guard status transitions (active <-> paused, resume, * -> terminated).
  if (input.status !== undefined) {
    assertStatusTransition(current.status, input.status);
  }

  if (input.managerAgentId !== undefined && input.managerAgentId !== null) {
    if (input.managerAgentId === agentId) {
      throw new ValidationError("An agent cannot report to itself");
    }
    await requireAgentInCompany(db, companyId, input.managerAgentId, "manager");
    if (await wouldCreateCycle(db, companyId, agentId, input.managerAgentId)) {
      throw new ValidationError(
        "Reporting-line change would create a cycle",
      );
    }
  }

  const data: Prisma.AxAgentUpdateInput = {
    name: input.name,
    title: input.title,
    description: input.description,
    responsibilities: input.responsibilities,
    status: input.status,
    adapterType: input.adapterType,
    adapterConfig: input.adapterConfig as Prisma.InputJsonValue | undefined,
    monthlyBudget: input.monthlyBudget,
    currency: input.currency,
    concurrencyLimit: input.concurrencyLimit,
    heartbeatEnabled: input.heartbeatEnabled,
    heartbeatSchedule: input.heartbeatSchedule,
  };
  // Stamp terminatedAt when moving into the terminal state.
  if (input.status === "terminated" && current.status !== "terminated") {
    data.terminatedAt = new Date();
  }
  if (input.managerAgentId !== undefined) {
    data.manager =
      input.managerAgentId === null
        ? { disconnect: true }
        : { connect: { id: input.managerAgentId } };
  }

  return db.axAgent.update({ where: { id: agentId }, data });
}
