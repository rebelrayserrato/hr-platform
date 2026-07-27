// Agent service. Every query is company-scoped, and reporting-line changes are
// validated to (a) reference a manager in the same company and (b) never create
// a cycle (parent spec rule 7).
import { Prisma } from "@hr/db";

import { requireAgentInCompany } from "./authz";
import type { AxDb } from "./client";
import { ConflictError, ValidationError } from "./errors";
import type { CreateAgentInput, UpdateAgentInput } from "./validation";

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

export function listAgents(db: AxDb, companyId: string) {
  return db.axAgent.findMany({
    where: { companyId },
    orderBy: { createdAt: "asc" },
  });
}

export function getAgent(db: AxDb, companyId: string, agentId: string) {
  return requireAgentInCompany(db, companyId, agentId);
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
  await requireAgentInCompany(db, companyId, agentId);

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
    heartbeatEnabled: input.heartbeatEnabled,
    heartbeatSchedule: input.heartbeatSchedule,
  };
  if (input.managerAgentId !== undefined) {
    data.manager =
      input.managerAgentId === null
        ? { disconnect: true }
        : { connect: { id: input.managerAgentId } };
  }

  return db.axAgent.update({ where: { id: agentId }, data });
}
