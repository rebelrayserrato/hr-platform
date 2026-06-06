// Database access layer for the HR platform.
//
// Exposes a singleton PrismaClient. In a multi-tenant context, callers should
// always scope queries by `organizationId`; a tenant-scoped wrapper and the
// PostgreSQL RLS policies (see prisma migrations) provide defense in depth.
//
// NOTE: the typed client surface is produced by `npm run db:generate`
// (`prisma generate`). CI runs that step before typecheck/build.
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export * from "@prisma/client";
export { withOrg, type TenantClient } from "./tenant";
export {
  findUserByEmail,
  membershipsForUser,
  verifyUserPassword,
  setUserPassword,
  type UserMembership,
  type AuthIdentity,
} from "./auth";
export { hashPassword, verifyPassword } from "./password";
export {
  provisionOrganization,
  type ProvisionOrganizationInput,
  type ProvisionOrganizationResult,
} from "./provision";
