// Company-scoped authorization for the Axarium control plane.
//
// Two guarantees, both enforced here at the application layer (parent spec
// rule 9):
//   1. Access control — the authenticated principal must hold an AxMembership
//      for the `companyId` in the request path.
//   2. Reference integrity — every referenced entity (manager, parent,
//      assignee, …) is loaded with a `companyId`-filtered query. A reference to
//      another company therefore cannot resolve, so cross-company references
//      are rejected AND every read/write is filtered by `companyId` by
//      construction. The same code path gives us both properties.
import type { AxDb } from "./client";
import { ForbiddenError, ValidationError } from "./errors";

/** The authenticated human behind a request (resolved from the JWT session). */
export interface AxPrincipal {
  userId: string;
}

/**
 * Assert the principal may act within `companyId`, returning their membership
 * (whose `role` callers can use for finer-grained checks). Throws
 * {@link ForbiddenError} when the principal is not a member — which also covers
 * a non-existent company, since no membership can reference one.
 */
export async function requireCompanyAccess(
  db: AxDb,
  companyId: string,
  principal: AxPrincipal,
) {
  const membership = await db.axMembership.findUnique({
    where: { companyId_userId: { companyId, userId: principal.userId } },
  });
  if (!membership) {
    throw new ForbiddenError("You are not a member of this company");
  }
  return membership;
}

/**
 * Load an agent that MUST belong to `companyId`. The `companyId` filter is what
 * makes cross-company references fail: an agent from another company simply
 * does not match, so `findFirst` returns null and we reject with 422.
 */
export async function requireAgentInCompany(
  db: AxDb,
  companyId: string,
  agentId: string,
  label = "agent",
) {
  const agent = await db.axAgent.findFirst({ where: { id: agentId, companyId } });
  if (!agent) {
    throw new ValidationError(
      `Referenced ${label} does not exist in this company`,
    );
  }
  return agent;
}

/**
 * Load an issue that MUST belong to `companyId`. Same isolation guarantee as
 * {@link requireAgentInCompany}.
 */
export async function requireIssueInCompany(
  db: AxDb,
  companyId: string,
  issueId: string,
  label = "issue",
) {
  const issue = await db.axIssue.findFirst({ where: { id: issueId, companyId } });
  if (!issue) {
    throw new ValidationError(
      `Referenced ${label} does not exist in this company`,
    );
  }
  return issue;
}

/**
 * Guard for entities already loaded elsewhere: reject when `entity.companyId`
 * differs from the request's company. Kept explicit so a future code path that
 * loads an entity without a company filter still cannot leak across companies.
 */
export function assertSameCompany(
  entity: { companyId: string } | null | undefined,
  companyId: string,
  label = "entity",
): void {
  if (!entity) {
    throw new ValidationError(`Referenced ${label} does not exist`);
  }
  if (entity.companyId !== companyId) {
    throw new ForbiddenError(
      `Referenced ${label} belongs to a different company`,
    );
  }
}
