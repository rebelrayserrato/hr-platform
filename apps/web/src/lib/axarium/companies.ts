// Company service. Companies are the top-level isolation boundary; creating one
// also bootstraps the creator as an `instance_admin` member so they can
// immediately manage it.
import { Prisma } from "@hr/db";

import type { AxPrincipal } from "./authz";
import { requireCompanyAccess } from "./authz";
import type { AxDb } from "./client";
import { ConflictError } from "./errors";
import type { CreateCompanyInput, UpdateCompanyInput } from "./validation";

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

/** Companies the principal can see: only those they are a member of. */
export function listCompanies(db: AxDb, principal: AxPrincipal) {
  return db.axCompany.findMany({
    where: { memberships: { some: { userId: principal.userId } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCompany(
  db: AxDb,
  principal: AxPrincipal,
  input: CreateCompanyInput,
) {
  try {
    return await db.$transaction(async (tx) => {
      const company = await tx.axCompany.create({
        data: {
          name: input.name,
          issuePrefix: input.issuePrefix,
          description: input.description,
          mission: input.mission,
          iconConfig: input.iconConfig as Prisma.InputJsonValue | undefined,
        },
      });
      await tx.axMembership.create({
        data: {
          companyId: company.id,
          userId: principal.userId,
          role: "instance_admin",
        },
      });
      return company;
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new ConflictError("issuePrefix is already in use");
    }
    throw err;
  }
}

export async function getCompany(
  db: AxDb,
  companyId: string,
  principal: AxPrincipal,
) {
  await requireCompanyAccess(db, companyId, principal);
  // Membership guarantees the row exists; a plain findUnique is safe here.
  return db.axCompany.findUnique({ where: { id: companyId } });
}

export async function updateCompany(
  db: AxDb,
  companyId: string,
  principal: AxPrincipal,
  input: UpdateCompanyInput,
) {
  await requireCompanyAccess(db, companyId, principal);
  return db.axCompany.update({
    where: { id: companyId },
    data: {
      name: input.name,
      description: input.description,
      mission: input.mission,
      status: input.status,
      iconConfig: input.iconConfig as Prisma.InputJsonValue | undefined,
    },
  });
}
