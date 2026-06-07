// Tenant-scoped data access for the acknowledgement flow + audit trail
// (RAYAAAA-22). Every function takes an `organizationId` and routes through
// `withOrg`, so RLS confines all queries to that tenant. Nothing here touches
// the raw Prisma client.
//
// IMMUTABILITY: there is deliberately NO function that updates or deletes an
// `Acknowledgement` or an `AuditLog`. A re-affirmation is a no-op (the unique
// constraint makes the first record the record); a correction is a new row. The
// migration's append-only triggers are the DB-layer backstop behind these
// omissions.
//
// CLAIMS GUARDRAIL (RAYAAAA-12 #3): this captures the record. Do NOT describe it
// as "audit-defensible", "legally binding", or a "certified e-signature" in any
// UI/marketing/contract until qualified legal review signs off.
import "server-only";

import { Prisma, withOrg } from "@hr/db";
import type {
  Acknowledgement,
  AuditEventType,
  Employee,
  PolicyVersion,
  TenantClient,
} from "@hr/db";

import { assignmentMatchesEmployee } from "./audience";
import type { AcknowledgePolicyInput } from "./validation";

/** Best-effort request metadata captured with an acknowledgement/view. PII. */
export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

const NO_META: RequestMeta = { ipAddress: null, userAgent: null };

// --- Audit log (append-only) -----------------------------------------------

interface AuditInput {
  eventType: AuditEventType;
  actorEmail?: string | null;
  employeeId?: string | null;
  policyVersionId?: string | null;
  acknowledgementId?: string | null;
  detail?: string | null;
  meta?: RequestMeta;
}

/**
 * Append one row to the audit stream within an existing tenant transaction.
 * Append-only by construction — there is no update/delete counterpart, and the
 * DB trigger blocks one even via a raw client.
 */
function writeAudit(
  db: TenantClient,
  organizationId: string,
  input: AuditInput,
): Promise<unknown> {
  const meta = input.meta ?? NO_META;
  return db.auditLog.create({
    data: {
      organizationId,
      eventType: input.eventType,
      actorEmail: input.actorEmail ?? null,
      employeeId: input.employeeId ?? null,
      policyVersionId: input.policyVersionId ?? null,
      acknowledgementId: input.acknowledgementId ?? null,
      detail: input.detail ?? null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
  });
}

/** Public entry point to record an audit event in its own transaction. */
export function recordAuditEvent(
  organizationId: string,
  input: AuditInput,
): Promise<void> {
  return withOrg(organizationId, async (db) => {
    await writeAudit(db, organizationId, input);
  });
}

// --- Onboarding integration ------------------------------------------------

/**
 * Sync an employee's policy-acknowledgement onboarding tasks to current state,
 * inside the caller's transaction:
 *   - ensure one "Acknowledge: <policy>" task exists per policy version targeted
 *     at the employee (via RAYAAAA-14 audience targeting);
 *   - mark it DONE iff a valid Acknowledgement exists, PENDING otherwise.
 *
 * This is what makes the checklist item complete ONLY on a captured
 * acknowledgement — never on a page view. Terminated employees are skipped
 * (targeting resolves against the ACTIVE roster). Idempotent.
 */
export async function syncEmployeePolicyTasks(
  db: TenantClient,
  organizationId: string,
  employee: Pick<
    Employee,
    "id" | "department" | "location" | "employmentStatus"
  >,
): Promise<void> {
  if (employee.employmentStatus !== "ACTIVE") return;

  const assignments = await db.assignment.findMany({
    include: {
      policyVersion: {
        select: { id: true, versionNumber: true, policy: { select: { name: true } } },
      },
    },
  });

  // Distinct targeted versions, with display metadata.
  const targeted = new Map<
    string,
    { versionNumber: number; policyName: string }
  >();
  for (const a of assignments) {
    if (!assignmentMatchesEmployee(a, employee)) continue;
    targeted.set(a.policyVersionId, {
      versionNumber: a.policyVersion.versionNumber,
      policyName: a.policyVersion.policy.name,
    });
  }
  if (targeted.size === 0) return;

  const [acks, existingTasks] = await Promise.all([
    db.acknowledgement.findMany({
      where: { employeeId: employee.id },
      select: { policyVersionId: true, acknowledgedAt: true },
    }),
    db.onboardingTask.findMany({
      where: { employeeId: employee.id, policyVersionId: { not: null } },
    }),
  ]);
  const ackAt = new Map(acks.map((a) => [a.policyVersionId, a.acknowledgedAt]));
  const taskByVersion = new Map(
    existingTasks.map((t) => [t.policyVersionId as string, t]),
  );

  // Place policy tasks after the manual checklist items.
  let position = 100;
  for (const [versionId, meta] of targeted) {
    const acknowledgedAt = ackAt.get(versionId) ?? null;
    const desired = acknowledgedAt ? "DONE" : "PENDING";
    const existing = taskByVersion.get(versionId);

    if (!existing) {
      try {
        await db.onboardingTask.create({
          data: {
            organizationId,
            employeeId: employee.id,
            policyVersionId: versionId,
            title: `Acknowledge: ${meta.policyName}`,
            description: `Read and acknowledge version ${meta.versionNumber} of this policy.`,
            status: desired,
            completedAt: acknowledgedAt,
            position: position++,
          },
        });
      } catch (err) {
        // A concurrent render may have created the same task first; the
        // [employeeId, policyVersionId] unique constraint makes that a no-op.
        if (
          !(
            err instanceof Prisma.PrismaClientKnownRequestError &&
            err.code === "P2002"
          )
        ) {
          throw err;
        }
      }
    } else if (existing.status !== desired) {
      await db.onboardingTask.update({
        where: { id: existing.id },
        data: { status: desired, completedAt: acknowledgedAt },
      });
    }
  }
}

// --- Employee-facing read --------------------------------------------------

export interface AssignedPolicy {
  versionId: string;
  policyId: string;
  policyName: string;
  versionNumber: number;
  contentType: PolicyVersion["contentType"];
  effectiveDate: Date;
  acknowledgedAt: Date | null;
}

/**
 * The policy versions targeted at one employee, each with whether they have
 * acknowledged it. Resolves assignments against the caller's own org only, so an
 * employee can never see another tenant's policy. De-duplicated by version.
 */
export function listAssignedPolicies(
  organizationId: string,
  employee: Pick<Employee, "id" | "department" | "location">,
): Promise<AssignedPolicy[]> {
  return withOrg(organizationId, async (db) => {
    const assignments = await db.assignment.findMany({
      include: {
        policyVersion: {
          select: {
            id: true,
            policyId: true,
            versionNumber: true,
            contentType: true,
            effectiveDate: true,
            policy: { select: { name: true } },
          },
        },
      },
    });

    const byVersion = new Map<string, AssignedPolicy>();
    for (const a of assignments) {
      if (!assignmentMatchesEmployee(a, employee)) continue;
      const v = a.policyVersion;
      if (byVersion.has(v.id)) continue;
      byVersion.set(v.id, {
        versionId: v.id,
        policyId: v.policyId,
        policyName: v.policy.name,
        versionNumber: v.versionNumber,
        contentType: v.contentType,
        effectiveDate: v.effectiveDate,
        acknowledgedAt: null,
      });
    }
    if (byVersion.size === 0) return [];

    const acks = await db.acknowledgement.findMany({
      where: { employeeId: employee.id },
      select: { policyVersionId: true, acknowledgedAt: true },
    });
    for (const ack of acks) {
      const row = byVersion.get(ack.policyVersionId);
      if (row) row.acknowledgedAt = ack.acknowledgedAt;
    }

    return [...byVersion.values()].sort((a, b) =>
      a.policyName.localeCompare(b.policyName),
    );
  });
}

export interface ReadableVersion {
  version: PolicyVersion;
  policyName: string;
  acknowledgedAt: Date | null;
}

/**
 * Fetch the full content of a policy version for an employee to READ, but only
 * if it is actually targeted at them (tenant + audience gated). Logs a VIEW
 * audit event. Returns null when the version is not assigned to this employee —
 * which also covers cross-tenant attempts, since resolution is org-scoped.
 */
export function getAssignedVersionToRead(
  organizationId: string,
  employee: Pick<Employee, "id" | "department" | "location">,
  versionId: string,
  meta: RequestMeta,
  actorEmail: string | null,
): Promise<ReadableVersion | null> {
  return withOrg(organizationId, async (db) => {
    if (!(await isVersionAssignedToEmployee(db, employee, versionId))) {
      return null;
    }
    const version = await db.policyVersion.findUnique({
      where: { id: versionId },
      include: { policy: { select: { name: true } } },
    });
    if (!version) return null;

    const ack = await db.acknowledgement.findUnique({
      where: {
        employeeId_policyVersionId: {
          employeeId: employee.id,
          policyVersionId: versionId,
        },
      },
      select: { acknowledgedAt: true },
    });

    await writeAudit(db, organizationId, {
      eventType: "VIEW",
      actorEmail,
      employeeId: employee.id,
      policyVersionId: versionId,
      meta,
    });

    const { policy, ...rest } = version;
    return {
      version: rest,
      policyName: policy.name,
      acknowledgedAt: ack?.acknowledgedAt ?? null,
    };
  });
}

/**
 * Fetch a version's raw content (body + PDF bytes) for an employee, gated by
 * audience + tenant, WITHOUT logging a VIEW. Backs the inline PDF stream for the
 * read page (the page itself logs the single VIEW event). Returns null when the
 * version is not assigned to this employee.
 */
export function getAssignedVersionContent(
  organizationId: string,
  employee: Pick<Employee, "department" | "location">,
  versionId: string,
): Promise<PolicyVersion | null> {
  return withOrg(organizationId, async (db) => {
    if (!(await isVersionAssignedToEmployee(db, employee, versionId))) {
      return null;
    }
    return db.policyVersion.findUnique({ where: { id: versionId } });
  });
}

// --- Acknowledge (append-only write) ---------------------------------------

export type AcknowledgeResult =
  | { ok: true; acknowledgement: Acknowledgement; alreadyAcknowledged: boolean }
  | { ok: false; reason: "NOT_ASSIGNED" };

/**
 * Capture an employee's acknowledgement of a policy version. Verifies the
 * version is targeted at them first (tenant + audience gated). The record is
 * immutable; re-affirming an already-acknowledged version is a no-op that
 * returns the existing record. On success, writes an ACKNOWLEDGE audit event and
 * flips the matching onboarding task to DONE — all atomically in one tx.
 */
export function recordAcknowledgement(
  organizationId: string,
  employee: Pick<
    Employee,
    "id" | "department" | "location" | "employmentStatus"
  >,
  input: AcknowledgePolicyInput,
  meta: RequestMeta,
  actorEmail: string | null,
): Promise<AcknowledgeResult> {
  return withOrg(organizationId, async (db) => {
    const versionId = input.policyVersionId;
    if (!(await isVersionAssignedToEmployee(db, employee, versionId))) {
      return { ok: false, reason: "NOT_ASSIGNED" };
    }

    const existing = await db.acknowledgement.findUnique({
      where: {
        employeeId_policyVersionId: {
          employeeId: employee.id,
          policyVersionId: versionId,
        },
      },
    });
    if (existing) {
      // Idempotent: the first record is the record (the table is append-only).
      await syncEmployeePolicyTasks(db, organizationId, employee);
      return { ok: true, acknowledgement: existing, alreadyAcknowledged: true };
    }

    const acknowledgement = await db.acknowledgement.create({
      data: {
        organizationId,
        employeeId: employee.id,
        policyVersionId: versionId,
        typedName: input.typedName,
        affirmed: true,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    await writeAudit(db, organizationId, {
      eventType: "ACKNOWLEDGE",
      actorEmail,
      employeeId: employee.id,
      policyVersionId: versionId,
      acknowledgementId: acknowledgement.id,
      meta,
    });

    await syncEmployeePolicyTasks(db, organizationId, employee);
    return { ok: true, acknowledgement, alreadyAcknowledged: false };
  });
}

// --- Internal --------------------------------------------------------------

/**
 * Whether `versionId` is targeted at `employee` via any of its assignments,
 * resolved against the caller's own org. Used to gate every employee-facing
 * read/write so audience targeting (RAYAAAA-14) governs access.
 */
async function isVersionAssignedToEmployee(
  db: TenantClient,
  employee: Pick<Employee, "department" | "location">,
  versionId: string,
): Promise<boolean> {
  const assignments = await db.assignment.findMany({
    where: { policyVersionId: versionId },
    select: { audienceType: true, audienceValue: true },
  });
  return assignments.some((a) => assignmentMatchesEmployee(a, employee));
}
