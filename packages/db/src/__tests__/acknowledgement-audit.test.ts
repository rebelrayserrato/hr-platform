/**
 * Acknowledgement + audit immutability and isolation (RAYAAAA-22 acceptance),
 * proven at the DB layer regardless of the UI:
 *   - an Acknowledgement cannot be UPDATEd or DELETEd via any path (the
 *     append-only trigger raises);
 *   - an AuditLog row cannot be UPDATEd or DELETEd via any path;
 *   - acknowledgements are tenant-isolated by RLS (org B can't see org A's).
 *
 * Like the other integration suites, this needs a real PostgreSQL (DATABASE_URL)
 * whose role is NOT superuser / BYPASSRLS, and is skipped when DATABASE_URL is
 * unset so CI can opt in. Because the new tables are append-only, this suite does
 * NOT delete its orgs in teardown (the triggers would block the cascade); it
 * uses unique slugs per run so rows never collide.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma, provisionOrganization, withOrg } from "../index";

function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("acknowledgement + audit immutability", () => {
  let orgAId: string;
  let orgBId: string;

  // Seed an org-A employee + policy version we can acknowledge.
  async function seedVersionAndEmployee(orgId: string) {
    return withOrg(orgId, async (db) => {
      const policy = await db.policy.create({
        data: { organizationId: orgId, name: uniqueSlug("Handbook") },
      });
      const version = await db.policyVersion.create({
        data: {
          organizationId: orgId,
          policyId: policy.id,
          versionNumber: 1,
          contentType: "RICH_TEXT",
          body: "Policy text the employee must read.",
          effectiveDate: new Date("2026-01-01"),
        },
      });
      const employee = await db.employee.create({
        data: {
          organizationId: orgId,
          firstName: "Dana",
          lastName: "Hire",
          workEmail: `dana-${uniqueSlug("a")}@ex.com`,
        },
      });
      return { versionId: version.id, employeeId: employee.id };
    });
  }

  beforeAll(async () => {
    const a = await provisionOrganization({
      organizationName: "Ack Org A",
      organizationSlug: uniqueSlug("ack-a"),
      adminEmail: `admin-${uniqueSlug("a")}@example.com`,
    });
    const b = await provisionOrganization({
      organizationName: "Ack Org B",
      organizationSlug: uniqueSlug("ack-b"),
      adminEmail: `admin-${uniqueSlug("b")}@example.com`,
    });
    orgAId = a.organizationId;
    orgBId = b.organizationId;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("an acknowledgement cannot be updated (append-only trigger)", async () => {
    const { versionId, employeeId } = await seedVersionAndEmployee(orgAId);
    const ack = await withOrg(orgAId, (db) =>
      db.acknowledgement.create({
        data: {
          organizationId: orgAId,
          employeeId,
          policyVersionId: versionId,
          typedName: "Dana Hire",
          affirmed: true,
          ipAddress: "203.0.113.7",
          userAgent: "vitest",
        },
      }),
    );

    await expect(
      withOrg(orgAId, (db) =>
        db.acknowledgement.update({
          where: { id: ack.id },
          data: { typedName: "Someone Else" },
        }),
      ),
    ).rejects.toThrow(/append-only/);

    const after = await withOrg(orgAId, (db) =>
      db.acknowledgement.findUnique({ where: { id: ack.id } }),
    );
    expect(after?.typedName).toBe("Dana Hire");
    expect(after?.ipAddress).toBe("203.0.113.7");
  });

  it("an acknowledgement cannot be deleted (append-only trigger)", async () => {
    const { versionId, employeeId } = await seedVersionAndEmployee(orgAId);
    const ack = await withOrg(orgAId, (db) =>
      db.acknowledgement.create({
        data: {
          organizationId: orgAId,
          employeeId,
          policyVersionId: versionId,
          typedName: "Dana Hire",
          affirmed: true,
        },
      }),
    );

    await expect(
      withOrg(orgAId, (db) =>
        db.acknowledgement.delete({ where: { id: ack.id } }),
      ),
    ).rejects.toThrow(/append-only/);

    const after = await withOrg(orgAId, (db) =>
      db.acknowledgement.findUnique({ where: { id: ack.id } }),
    );
    expect(after?.id).toBe(ack.id);
  });

  it("an audit log row cannot be updated or deleted (append-only trigger)", async () => {
    const log = await withOrg(orgAId, (db) =>
      db.auditLog.create({
        data: { organizationId: orgAId, eventType: "VIEW", detail: "opened" },
      }),
    );

    await expect(
      withOrg(orgAId, (db) =>
        db.auditLog.update({
          where: { id: log.id },
          data: { detail: "tampered" },
        }),
      ),
    ).rejects.toThrow(/append-only/);

    await expect(
      withOrg(orgAId, (db) => db.auditLog.delete({ where: { id: log.id } })),
    ).rejects.toThrow(/append-only/);

    const after = await withOrg(orgAId, (db) =>
      db.auditLog.findUnique({ where: { id: log.id } }),
    );
    expect(after?.detail).toBe("opened");
  });

  it("an acknowledgement created in org-A is invisible from org-B", async () => {
    const { versionId, employeeId } = await seedVersionAndEmployee(orgAId);
    await withOrg(orgAId, (db) =>
      db.acknowledgement.create({
        data: {
          organizationId: orgAId,
          employeeId,
          policyVersionId: versionId,
          typedName: "Dana Hire",
          affirmed: true,
        },
      }),
    );

    const fromB = await withOrg(orgBId, (db) =>
      db.acknowledgement.findMany({ where: { policyVersionId: versionId } }),
    );
    expect(fromB).toHaveLength(0);

    // And org-B cannot forge an acknowledgement against org-A's version: RLS
    // WITH CHECK rejects writing a row stamped with another org's id.
    await expect(
      withOrg(orgBId, (db) =>
        db.acknowledgement.create({
          data: {
            organizationId: orgAId,
            employeeId,
            policyVersionId: versionId,
            typedName: "Intruder",
            affirmed: true,
          },
        }),
      ),
    ).rejects.toThrow();
  });
});
