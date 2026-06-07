// Tenant-scoped data access for policies, immutable versions, and audience
// targeting (RAYAAAA-14). Every function takes an `organizationId` and routes
// through `withOrg`, so RLS confines all queries to that tenant. Nothing here
// touches the raw Prisma client.
//
// IMMUTABILITY: there is deliberately NO function that updates or deletes a
// `PolicyVersion`. Corrections are published as a new version. The migration's
// append-only trigger is the DB-layer backstop behind this omission.
import "server-only";

import { Prisma, withOrg } from "@hr/db";
import type { Assignment, Employee, Policy, PolicyVersion } from "@hr/db";

import { audienceWhere } from "./audience";
import type {
  CreateAssignmentInput,
  CreatePolicyInput,
  PublishVersionInput,
} from "./validation";

/** Thrown when a policy name already exists on the tenant. */
export class DuplicatePolicyError extends Error {
  constructor(public policyName: string) {
    super(`A policy named "${policyName}" already exists.`);
    this.name = "DuplicatePolicyError";
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

// Version content arrives validated; exactly one channel is populated. Map it to
// the persisted columns, leaving the other channel null.
type VersionContentInput = Pick<
  PublishVersionInput,
  "contentType" | "body" | "pdfBase64" | "pdfFilename"
>;

function versionContentData(input: VersionContentInput) {
  if (input.contentType === "RICH_TEXT") {
    return {
      contentType: "RICH_TEXT" as const,
      body: input.body ?? "",
      pdfData: null,
      pdfFilename: null,
    };
  }
  return {
    contentType: "PDF" as const,
    body: null,
    pdfData: Buffer.from(input.pdfBase64 ?? "", "base64"),
    pdfFilename: input.pdfFilename ?? "policy.pdf",
  };
}

// --- Listing & history -----------------------------------------------------

export interface PolicySummary {
  id: string;
  name: string;
  createdAt: Date;
  versionCount: number;
  latestVersion: {
    versionNumber: number;
    effectiveDate: Date;
    publishedAt: Date;
  } | null;
}

/** List the tenant's policies, newest first, with latest-version summary. */
export function listPolicies(organizationId: string): Promise<PolicySummary[]> {
  return withOrg(organizationId, async (db) => {
    const rows = await db.policy.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { versions: true } },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: { versionNumber: true, effectiveDate: true, publishedAt: true },
        },
      },
    });
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      createdAt: p.createdAt,
      versionCount: p._count.versions,
      latestVersion: p.versions[0] ?? null,
    }));
  });
}

// Version metadata for history views — never includes the (potentially large)
// body or PDF bytes, which are fetched on demand via the download route.
const versionMetaSelect = {
  id: true,
  versionNumber: true,
  contentType: true,
  effectiveDate: true,
  publishedAt: true,
  publishedBy: true,
  pdfFilename: true,
} satisfies Prisma.PolicyVersionSelect;

export type PolicyVersionMeta = Prisma.PolicyVersionGetPayload<{
  select: typeof versionMetaSelect;
}>;

export interface PolicyWithHistory {
  id: string;
  name: string;
  createdAt: Date;
  versions: PolicyVersionMeta[];
}

/** Fetch a policy and its full version history (newest first), or null. */
export function getPolicyWithHistory(
  organizationId: string,
  policyId: string,
): Promise<PolicyWithHistory | null> {
  return withOrg(organizationId, async (db) => {
    const policy = await db.policy.findUnique({
      where: { id: policyId },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          select: versionMetaSelect,
        },
      },
    });
    return policy;
  });
}

/**
 * Fetch a single version's full content (body + PDF bytes), or null. Backs the
 * download route; this is the byte-for-byte retrieval of an immutable version.
 */
export function getVersionContent(
  organizationId: string,
  versionId: string,
): Promise<PolicyVersion | null> {
  return withOrg(organizationId, (db) =>
    db.policyVersion.findUnique({ where: { id: versionId } }),
  );
}

// --- Publishing (append-only) ----------------------------------------------

export interface PublishResult {
  policy: Policy;
  version: PolicyVersion;
}

/** Create a policy and publish its first version (v1) atomically. */
export function createPolicyWithFirstVersion(
  organizationId: string,
  input: CreatePolicyInput,
  publishedBy: string | null,
): Promise<PublishResult> {
  return withOrg(organizationId, async (db) => {
    try {
      const policy = await db.policy.create({
        data: { organizationId, name: input.name },
      });
      const version = await db.policyVersion.create({
        data: {
          organizationId,
          policyId: policy.id,
          versionNumber: 1,
          effectiveDate: input.effectiveDate,
          publishedBy,
          ...versionContentData(input),
        },
      });
      return { policy, version };
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicatePolicyError(input.name);
      throw err;
    }
  });
}

/**
 * Publish a NEW version of an existing policy. Computes the next version number
 * as max+1 within the transaction; the `@@unique([policyId, versionNumber])`
 * constraint guards against a concurrent publisher, in which case we recompute
 * and retry. Returns null if the policy is not in the tenant.
 */
export function publishVersion(
  organizationId: string,
  policyId: string,
  input: PublishVersionInput,
  publishedBy: string | null,
): Promise<PolicyVersion | null> {
  return withOrg(organizationId, async (db) => {
    const policy = await db.policy.findUnique({ where: { id: policyId } });
    if (!policy) return null;

    const content = versionContentData(input);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const latest = await db.policyVersion.findFirst({
        where: { policyId },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });
      const versionNumber = (latest?.versionNumber ?? 0) + 1;
      try {
        return await db.policyVersion.create({
          data: {
            organizationId,
            policyId,
            versionNumber,
            effectiveDate: input.effectiveDate,
            publishedBy,
            ...content,
          },
        });
      } catch (err) {
        if (isUniqueViolation(err)) continue; // lost the race; recompute.
        throw err;
      }
    }
    throw new Error("publishVersion: could not allocate a version number");
  });
}

// --- Audience targeting ----------------------------------------------------

/**
 * Target a version at an audience. Verifies the version belongs to the tenant
 * first; the audience value is dropped for ALL. Returns null if the version is
 * not in the tenant.
 */
export function createAssignment(
  organizationId: string,
  versionId: string,
  input: CreateAssignmentInput,
  createdBy: string | null,
): Promise<Assignment | null> {
  return withOrg(organizationId, async (db) => {
    const version = await db.policyVersion.findUnique({
      where: { id: versionId },
      select: { id: true },
    });
    if (!version) return null;
    const audienceValue =
      input.audienceType === "ALL" ? null : (input.audienceValue ?? null);
    const assignment = await db.assignment.create({
      data: {
        organizationId,
        policyVersionId: versionId,
        audienceType: input.audienceType,
        audienceValue,
        createdBy,
      },
    });
    // Append an ASSIGN event to the audit trail (RAYAAAA-22). Same tx, so the
    // assignment and its audit record commit together.
    await db.auditLog.create({
      data: {
        organizationId,
        eventType: "ASSIGN",
        actorEmail: createdBy,
        policyVersionId: versionId,
        detail:
          input.audienceType === "ALL"
            ? "Targeted: everyone"
            : `Targeted: ${input.audienceType} = ${audienceValue}`,
      },
    });
    return assignment;
  });
}

export interface VersionTargeting {
  assignments: Assignment[];
  /** The resolved roster the assignments target, de-duplicated. */
  employees: Employee[];
}

/**
 * Resolve the employees a version currently targets, by unioning all of its
 * assignments' audiences against the tenant's ACTIVE roster. Because the query
 * runs through `withOrg`, resolution can only ever see the caller's own org —
 * tenant isolation holds even if an assignment value collides across orgs.
 */
export function getVersionTargeting(
  organizationId: string,
  versionId: string,
): Promise<VersionTargeting> {
  return withOrg(organizationId, async (db) => {
    const assignments = await db.assignment.findMany({
      where: { policyVersionId: versionId },
      orderBy: { createdAt: "asc" },
    });
    if (assignments.length === 0) return { assignments, employees: [] };

    const employees = await db.employee.findMany({
      where: {
        employmentStatus: "ACTIVE",
        OR: assignments.map((a) => audienceWhere(a.audienceType, a.audienceValue)),
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    return { assignments, employees };
  });
}
