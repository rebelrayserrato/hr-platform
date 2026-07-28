// Artifact service.
import { Prisma } from "@hr/db";
import { NotFoundError } from "./errors";
import type { AxDb } from "./client";

export interface ListArtifactsFilter {
  agentId?: string;
  runId?: string;
  issueId?: string;
  type?: string;
  limit?: number;
}

export function listArtifacts(
  db: AxDb,
  companyId: string,
  filter: ListArtifactsFilter = {},
) {
  return db.axArtifact.findMany({
    where: {
      companyId,
      ...(filter.agentId ? { agentId: filter.agentId } : {}),
      ...(filter.runId ? { runId: filter.runId } : {}),
      ...(filter.issueId ? { issueId: filter.issueId } : {}),
      ...(filter.type ? { type: filter.type } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: filter.limit ?? 100,
  });
}

export async function getArtifact(
  db: AxDb,
  companyId: string,
  artifactId: string,
) {
  const artifact = await db.axArtifact.findFirst({
    where: { id: artifactId, companyId },
  });
  if (!artifact) throw new NotFoundError(`Artifact ${artifactId} not found`);
  return artifact;
}

export interface CreateArtifactInput {
  name: string;
  type?: string;
  mimeType?: string;
  storageLocation?: string;
  size?: number;
  agentId?: string;
  runId?: string;
  issueId?: string;
  metadata?: Record<string, unknown>;
}

export function createArtifact(
  db: AxDb,
  companyId: string,
  input: CreateArtifactInput,
) {
  return db.axArtifact.create({
    data: {
      companyId,
      name: input.name,
      type: input.type ?? "document",
      mimeType: input.mimeType,
      storageLocation: input.storageLocation,
      size: input.size,
      agentId: input.agentId,
      runId: input.runId,
      issueId: input.issueId,
      metadata: input.metadata as Prisma.InputJsonValue | undefined,
    },
  });
}
