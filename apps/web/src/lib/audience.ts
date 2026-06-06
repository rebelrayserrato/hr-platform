// Pure audience-resolution logic for policy targeting (RAYAAAA-14).
//
// Kept free of `server-only` and of any runtime `@hr/db` import so it can be
// unit-tested without a database. It only produces a Prisma `where` fragment;
// the tenant-scoped query that applies it (and thus the tenant isolation) lives
// in `policies.ts`.
import type { Prisma } from "@hr/db";

export type AudienceType = "ALL" | "DEPARTMENT" | "LOCATION";

/**
 * Translate one assignment's audience into an Employee filter fragment:
 *   - ALL        -> matches every employee ({} adds no constraint)
 *   - DEPARTMENT -> employees whose `department` equals the value
 *   - LOCATION   -> employees whose `location` equals the value
 *
 * The result is always combined with a tenant scope (via `withOrg`) and an
 * active-employment filter by the caller, so it never widens beyond the org.
 */
export function audienceWhere(
  audienceType: AudienceType,
  audienceValue: string | null,
): Prisma.EmployeeWhereInput {
  switch (audienceType) {
    case "DEPARTMENT":
      return { department: audienceValue };
    case "LOCATION":
      return { location: audienceValue };
    case "ALL":
    default:
      return {};
  }
}
