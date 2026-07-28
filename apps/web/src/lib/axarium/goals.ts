// Goal service. Goals form a hierarchy: mission → project goal → agent goal → task.
import { NotFoundError } from "./errors";
import type { AxDb } from "./client";

export interface ListGoalsFilter {
  parentGoalId?: string | null;
  ownerAgentId?: string;
  status?: string;
  limit?: number;
}

export function listGoals(
  db: AxDb,
  companyId: string,
  filter: ListGoalsFilter = {},
) {
  return db.axGoal.findMany({
    where: {
      companyId,
      ...(filter.ownerAgentId ? { ownerAgentId: filter.ownerAgentId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.parentGoalId !== undefined
        ? { parentGoalId: filter.parentGoalId }
        : {}),
    },
    include: { children: { select: { id: true } } },
    orderBy: { createdAt: "asc" },
    take: filter.limit ?? 100,
  });
}

export async function getGoal(db: AxDb, companyId: string, goalId: string) {
  const goal = await db.axGoal.findFirst({
    where: { id: goalId, companyId },
    include: { children: true, parent: true },
  });
  if (!goal) throw new NotFoundError(`Goal ${goalId} not found`);
  return goal;
}

export interface CreateGoalInput {
  title: string;
  description?: string;
  parentGoalId?: string;
  ownerAgentId?: string;
  targetValue?: number;
  unit?: string;
  dueAt?: Date;
}

export function createGoal(
  db: AxDb,
  companyId: string,
  input: CreateGoalInput,
) {
  return db.axGoal.create({
    data: {
      companyId,
      title: input.title,
      description: input.description,
      parentGoalId: input.parentGoalId,
      ownerAgentId: input.ownerAgentId,
      targetValue: input.targetValue,
      unit: input.unit,
      dueAt: input.dueAt,
    },
  });
}

export async function updateGoal(
  db: AxDb,
  companyId: string,
  goalId: string,
  input: Partial<CreateGoalInput> & { status?: string; currentValue?: number },
) {
  const existing = await db.axGoal.findFirst({ where: { id: goalId, companyId } });
  if (!existing) throw new NotFoundError(`Goal ${goalId} not found`);
  return db.axGoal.update({ where: { id: goalId }, data: input });
}
