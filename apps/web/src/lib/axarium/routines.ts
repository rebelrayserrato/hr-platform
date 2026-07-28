// Routine service.
import { Prisma } from "@hr/db";
import { NotFoundError } from "./errors";
import type { AxDb } from "./client";

export function listRoutines(
  db: AxDb,
  companyId: string,
  filter: { ownerAgentId?: string; enabled?: boolean; limit?: number } = {},
) {
  return db.axRoutine.findMany({
    where: {
      companyId,
      ...(filter.ownerAgentId ? { ownerAgentId: filter.ownerAgentId } : {}),
      ...(filter.enabled !== undefined ? { enabled: filter.enabled } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: filter.limit ?? 100,
  });
}

export async function getRoutine(
  db: AxDb,
  companyId: string,
  routineId: string,
) {
  const routine = await db.axRoutine.findFirst({
    where: { id: routineId, companyId },
  });
  if (!routine) throw new NotFoundError(`Routine ${routineId} not found`);
  return routine;
}

export interface CreateRoutineInput {
  name: string;
  description?: string;
  ownerAgentId?: string;
  schedule?: string;
  timezone?: string;
  enabled?: boolean;
  template?: Record<string, unknown>;
}

export function createRoutine(
  db: AxDb,
  companyId: string,
  input: CreateRoutineInput,
) {
  return db.axRoutine.create({
    data: {
      companyId,
      name: input.name,
      description: input.description,
      ownerAgentId: input.ownerAgentId,
      schedule: input.schedule,
      timezone: input.timezone ?? "UTC",
      enabled: input.enabled ?? true,
      template: input.template as Prisma.InputJsonValue | undefined,
    },
  });
}
