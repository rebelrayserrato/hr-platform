// Activity service. Append-only audit trail for company-scoped events.
import { Prisma } from "@hr/db";
import type { AxActorType } from "@hr/db";

import type { AxDb } from "./client";

export interface ListActivityFilter {
  actorType?: AxActorType;
  actorId?: string;
  objectType?: string;
  objectId?: string;
  since?: Date;
  limit?: number;
}

export function listActivity(
  db: AxDb,
  companyId: string,
  filter: ListActivityFilter = {},
) {
  return db.axActivityEvent.findMany({
    where: {
      companyId,
      ...(filter.actorType ? { actorType: filter.actorType } : {}),
      ...(filter.actorId ? { actorId: filter.actorId } : {}),
      ...(filter.objectType ? { objectType: filter.objectType } : {}),
      ...(filter.objectId ? { objectId: filter.objectId } : {}),
      ...(filter.since ? { createdAt: { gte: filter.since } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: filter.limit ?? 100,
  });
}

export interface RecordActivityInput {
  actorType: AxActorType;
  actorId?: string;
  verb: string;
  objectType?: string;
  objectId?: string;
  metadata?: Record<string, unknown>;
}

export function recordActivity(
  db: AxDb,
  companyId: string,
  input: RecordActivityInput,
) {
  return db.axActivityEvent.create({
    data: {
      companyId,
      actorType: input.actorType,
      actorId: input.actorId,
      verb: input.verb,
      objectType: input.objectType,
      objectId: input.objectId,
      metadata: input.metadata as Prisma.InputJsonValue | undefined,
    },
  });
}
