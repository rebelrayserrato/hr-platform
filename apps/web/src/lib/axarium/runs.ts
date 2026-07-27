// Run service. Runs are company-scoped execution sessions for an agent.
// Each run records its events (log/tool-call/output) in ordered AxRunEvent rows.
import { Prisma } from "@hr/db";
import type { AxRunStatus } from "@hr/db";

import type { AxDb } from "./client";
import { NotFoundError } from "./errors";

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
  meta?: Record<string, unknown>;
}

export function createRun(db: AxDb, companyId: string, input: CreateRunInput) {
  return db.axRun.create({
    data: {
      companyId,
      agentId: input.agentId,
      issueId: input.issueId,
      trigger: input.trigger,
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
  return db.axRun.update({ where: { id: runId }, data: input });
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

export function listRunEvents(db: AxDb, companyId: string, runId: string) {
  return db.axRunEvent.findMany({
    where: { runId, companyId },
    orderBy: { seq: "asc" },
  });
}
