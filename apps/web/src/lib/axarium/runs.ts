// Run service. Runs are company-scoped execution sessions for an agent.
// Each run records its events (log/tool-call/output) in ordered AxRunEvent rows.
import { Prisma } from "@hr/db";
import type { AxRunStatus } from "@hr/db";

import { requireAgentInCompany, requireIssueInCompany } from "./authz";
import type { AxDb } from "./client";
import { ConflictError, NotFoundError } from "./errors";
import { currentPeriodStart } from "./period";

// Statuses from which an agent may begin (or resume) a run.
const RUNNABLE_STATUSES = new Set(["active", "idle"]);

/**
 * Assert an agent may start/resume a run right now (spec RAYAAAA-329):
 *   1. runnable status (active | idle)
 *   2. monthly budget not already exceeded (sum of this period's cost events)
 *   3. concurrency: fewer than `concurrencyLimit` runs currently `running`
 * `ignoreRunId` excludes the run being resumed from the concurrency count.
 */
export async function assertAgentCanRun(
  db: AxDb,
  companyId: string,
  agentId: string,
  ignoreRunId?: string,
) {
  const agent = await requireAgentInCompany(db, companyId, agentId);

  if (!RUNNABLE_STATUSES.has(agent.status)) {
    throw new ConflictError(
      `Agent is ${agent.status}; only active or idle agents can run`,
    );
  }

  if (agent.monthlyBudget != null) {
    const spentAgg = await db.axCostEvent.aggregate({
      where: { companyId, agentId, createdAt: { gte: currentPeriodStart() } },
      _sum: { amount: true },
    });
    const spent = spentAgg._sum.amount ?? new Prisma.Decimal(0);
    if (new Prisma.Decimal(spent).greaterThanOrEqualTo(agent.monthlyBudget)) {
      throw new ConflictError(
        "Agent monthly budget exceeded for the current period",
      );
    }
  }

  const running = await db.axRun.count({
    where: {
      companyId,
      agentId,
      status: "running",
      ...(ignoreRunId ? { id: { not: ignoreRunId } } : {}),
    },
  });
  if (running >= agent.concurrencyLimit) {
    throw new ConflictError(
      `Agent concurrency limit reached (${running}/${agent.concurrencyLimit} running)`,
    );
  }

  return agent;
}

export interface ListRunsFilter {
  agentId?: string;
  issueId?: string;
  status?: AxRunStatus;
  limit?: number;
}

export function listRuns(db: AxDb, companyId: string, filter: ListRunsFilter = {}) {
  return db.axRun.findMany({
    where: {
      companyId,
      ...(filter.agentId ? { agentId: filter.agentId } : {}),
      ...(filter.issueId ? { issueId: filter.issueId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: filter.limit ?? 50,
  });
}

export async function getRun(db: AxDb, companyId: string, runId: string) {
  const run = await db.axRun.findFirst({
    where: { id: runId, companyId },
    include: { events: { orderBy: { seq: "asc" } } },
  });
  if (!run) throw new NotFoundError(`Run ${runId} not found`);
  return run;
}

export interface CreateRunInput {
  agentId?: string;
  issueId?: string;
  trigger?: string;
  triggerType?: string;
  triggerId?: string;
  sessionId?: string;
  input?: Record<string, unknown>;
  meta?: Record<string, unknown>;
}

/**
 * Create a queued run. When an `agentId` is given the run preconditions
 * (status / budget / concurrency) are enforced first; a referenced issue must
 * belong to the same company.
 */
export async function createRun(
  db: AxDb,
  companyId: string,
  input: CreateRunInput,
) {
  if (input.agentId) {
    await assertAgentCanRun(db, companyId, input.agentId);
  }
  if (input.issueId) {
    await requireIssueInCompany(db, companyId, input.issueId);
  }
  return db.axRun.create({
    data: {
      companyId,
      agentId: input.agentId,
      issueId: input.issueId,
      trigger: input.trigger,
      triggerType: input.triggerType,
      triggerId: input.triggerId,
      sessionId: input.sessionId,
      input: input.input as Prisma.InputJsonValue | undefined,
      meta: input.meta as Prisma.InputJsonValue | undefined,
      status: "queued",
    },
  });
}

export interface UpdateRunInput {
  status?: AxRunStatus;
  startedAt?: Date | null;
  finishedAt?: Date | null;
  error?: string | null;
}

export async function updateRun(
  db: AxDb,
  companyId: string,
  runId: string,
  input: { status?: AxRunStatus; error?: string | null },
) {
  const existing = await db.axRun.findFirst({ where: { id: runId, companyId } });
  if (!existing) throw new NotFoundError(`Run ${runId} not found`);

  const data: Prisma.AxRunUpdateInput = { ...input };
  // Resuming a run into `running` re-checks the agent's run preconditions and
  // stamps the start time; terminal states stamp the finish time.
  if (input.status === "running" && existing.status !== "running") {
    if (existing.agentId) {
      await assertAgentCanRun(db, companyId, existing.agentId, runId);
    }
    if (!existing.startedAt) data.startedAt = new Date();
  }
  if (
    input.status &&
    ["succeeded", "failed", "cancelled"].includes(input.status)
  ) {
    data.finishedAt = new Date();
  }
  return db.axRun.update({ where: { id: runId }, data });
}

export interface CreateRunEventInput {
  type: string;
  payload?: Record<string, unknown>;
}

export async function addRunEvent(
  db: AxDb,
  companyId: string,
  runId: string,
  input: CreateRunEventInput,
) {
  const run = await db.axRun.findFirst({ where: { id: runId, companyId } });
  if (!run) throw new NotFoundError(`Run ${runId} not found`);
  const last = await db.axRunEvent.findFirst({
    where: { runId },
    orderBy: { seq: "desc" },
    select: { seq: true },
  });
  return db.axRunEvent.create({
    data: {
      runId,
      companyId,
      seq: (last?.seq ?? -1) + 1,
      type: input.type,
      payload: input.payload as Prisma.InputJsonValue | undefined,
    },
  });
}

export function listRunEvents(
  db: AxDb,
  companyId: string,
  runId: string,
  afterSeq?: number,
) {
  return db.axRunEvent.findMany({
    where: {
      runId,
      companyId,
      ...(afterSeq != null ? { seq: { gt: afterSeq } } : {}),
    },
    orderBy: { seq: "asc" },
  });
}
