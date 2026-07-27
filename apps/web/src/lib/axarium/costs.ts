// Cost service. Records and queries cost events for agents and companies.
import { Prisma } from "@hr/db";

import type { AxDb } from "./client";

export interface ListCostEventsFilter {
  agentId?: string;
  since?: Date;
  until?: Date;
  limit?: number;
}

export function listCostEvents(
  db: AxDb,
  companyId: string,
  filter: ListCostEventsFilter = {},
) {
  return db.axCostEvent.findMany({
    where: {
      companyId,
      ...(filter.agentId ? { agentId: filter.agentId } : {}),
      ...(filter.since || filter.until
        ? {
            createdAt: {
              ...(filter.since ? { gte: filter.since } : {}),
              ...(filter.until ? { lte: filter.until } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: filter.limit ?? 200,
  });
}

export async function getAgentSpend(
  db: AxDb,
  companyId: string,
  agentId: string,
  periodStart: Date,
): Promise<number> {
  const result = await db.axCostEvent.aggregate({
    where: { companyId, agentId, createdAt: { gte: periodStart } },
    _sum: { amount: true },
  });
  return Number(result._sum.amount ?? 0);
}

export async function getCompanySpend(
  db: AxDb,
  companyId: string,
  periodStart: Date,
): Promise<number> {
  const result = await db.axCostEvent.aggregate({
    where: { companyId, createdAt: { gte: periodStart } },
    _sum: { amount: true },
  });
  return Number(result._sum.amount ?? 0);
}

export interface RecordCostInput {
  agentId?: string;
  runId?: string;
  amount: number;
  currency?: string;
  kind?: string;
  quantity?: number;
  meta?: Record<string, unknown>;
}

export function recordCost(db: AxDb, companyId: string, input: RecordCostInput) {
  return db.axCostEvent.create({
    data: {
      companyId,
      agentId: input.agentId,
      runId: input.runId,
      amount: input.amount,
      currency: input.currency ?? "USD",
      kind: input.kind,
      quantity: input.quantity,
      meta: input.meta as Prisma.InputJsonValue | undefined,
    },
  });
}
