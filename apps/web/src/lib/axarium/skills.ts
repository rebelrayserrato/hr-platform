// Skill service.
import { NotFoundError } from "./errors";
import type { AxDb } from "./client";

export function listSkills(
  db: AxDb,
  companyId: string,
  filter: { status?: string; limit?: number } = {},
) {
  return db.axSkill.findMany({
    where: {
      companyId,
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: { name: "asc" },
    take: filter.limit ?? 100,
  });
}

export async function getSkill(db: AxDb, companyId: string, skillId: string) {
  const skill = await db.axSkill.findFirst({
    where: { id: skillId, companyId },
  });
  if (!skill) throw new NotFoundError(`Skill ${skillId} not found`);
  return skill;
}

export interface CreateSkillInput {
  name: string;
  description?: string;
  content: string;
  version?: string;
  source?: string;
}

export function createSkill(
  db: AxDb,
  companyId: string,
  input: CreateSkillInput,
) {
  return db.axSkill.create({
    data: {
      companyId,
      name: input.name,
      description: input.description,
      content: input.content,
      version: input.version ?? "1.0.0",
      source: input.source,
    },
  });
}

export async function updateSkill(
  db: AxDb,
  companyId: string,
  skillId: string,
  input: Partial<CreateSkillInput> & { status?: string },
) {
  const existing = await db.axSkill.findFirst({ where: { id: skillId, companyId } });
  if (!existing) throw new NotFoundError(`Skill ${skillId} not found`);
  return db.axSkill.update({ where: { id: skillId }, data: input });
}
