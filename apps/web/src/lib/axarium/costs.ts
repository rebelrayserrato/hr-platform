// Cost service. Records and queries cost events for agents and companies.
import { Prisma } from "@hr/db";

import type { AxDb } from "./client";
import { currentPeriodStart } from "./period";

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

export async function recordCost(
  db: AxDb,
  companyId: string,
  input: RecordCostInput,
) {
  const event = await db.axCostEvent.create({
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

  // Budget enforcement: check utilization after recording the cost.
  // At ≥100%: auto-pause the agent and emit a budget_exhausted activity event.
  // At ≥80% (but <100%): emit a budget_warning activity event.
  if (input.agentId) {
    const agent = await db.axAgent.findFirst({
      where: { id: input.agentId, companyId },
      select: { monthlyBudget: true, status: true },
    });

    if (agent?.monthlyBudget != null) {
      const periodAgg = await db.axCostEvent.aggregate({
        where: {
          companyId,
          agentId: input.agentId,
          createdAt: { gte: currentPeriodStart() },
        },
        _sum: { amount: true },
      });
      const spent = new Prisma.Decimal(periodAgg._sum.amount ?? 0);
      const budget = new Prisma.Decimal(agent.monthlyBudget);
      const pct = budget.greaterThan(0)
        ? Math.round(spent.dividedBy(budget).times(100).toNumber())
        : 0;

      if (spent.greaterThanOrEqualTo(budget)) {
        // Hard stop: pause the agent if not already paused.
        if (agent.status !== "budget_paused") {
          await db.axAgent.update({
            where: { id: input.agentId },
            data: { status: "budget_paused" },
          });
        }
        await db.axActivityEvent.create({
          data: {
            companyId,
            actorType: "system",
            verb: "budget_exhausted",
            objectType: "agent",
            objectId: input.agentId,
            metadata: {
              spent: Number(spent),
              budget: Number(budget),
              utilizationPct: pct,
              currency: input.currency ?? "USD",
            } as Prisma.InputJsonValue,
          },
        });
      } else if (pct >= 80) {
        // Soft warning (emitted every cost event in the 80–99% band — callers
        // can deduplicate by checking recent activity if needed).
        await db.axActivityEvent.create({
          data: {
            companyId,
            actorType: "system",
            verb: "budget_warning",
            objectType: "agent",
            objectId: input.agentId,
            metadata: {
              spent: Number(spent),
              budget: Number(budget),
              utilizationPct: pct,
              currency: input.currency ?? "USD",
            } as Prisma.InputJsonValue,
          },
        });
      }
    }
  }

  return event;
}
