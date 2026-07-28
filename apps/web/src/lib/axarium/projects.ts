// Project service.
import { NotFoundError } from "./errors";
import type { AxDb } from "./client";

export interface ListProjectsFilter {
  status?: string;
  leadAgentId?: string;
  limit?: number;
}

export function listProjects(
  db: AxDb,
  companyId: string,
  filter: ListProjectsFilter = {},
) {
  return db.axProject.findMany({
    where: {
      companyId,
      archivedAt: null,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.leadAgentId ? { leadAgentId: filter.leadAgentId } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: filter.limit ?? 100,
  });
}

export async function getProject(
  db: AxDb,
  companyId: string,
  projectId: string,
) {
  const project = await db.axProject.findFirst({
    where: { id: projectId, companyId },
  });
  if (!project) throw new NotFoundError(`Project ${projectId} not found`);
  return project;
}

export interface CreateProjectInput {
  name: string;
  key?: string;
  description?: string;
  leadAgentId?: string;
}

export function createProject(
  db: AxDb,
  companyId: string,
  input: CreateProjectInput,
) {
  return db.axProject.create({
    data: {
      companyId,
      name: input.name,
      key: input.key,
      description: input.description,
      leadAgentId: input.leadAgentId,
    },
  });
}

export async function updateProject(
  db: AxDb,
  companyId: string,
  projectId: string,
  input: Partial<CreateProjectInput> & { status?: string; archivedAt?: Date | null },
) {
  const existing = await db.axProject.findFirst({ where: { id: projectId, companyId } });
  if (!existing) throw new NotFoundError(`Project ${projectId} not found`);
  return db.axProject.update({ where: { id: projectId }, data: input });
}
