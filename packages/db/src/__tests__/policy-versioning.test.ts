/**
 * Policy versioning guarantees (RAYAAAA-14 acceptance), proven at the DB layer.
 *
 * Covers the acceptance criteria that must hold regardless of the UI:
 *   - publishing again creates v2 while v1 stays byte-for-byte unchanged;
 *   - a published version cannot be UPDATEd or DELETEd via any path (the
 *     append-only trigger raises) — corrections require a new version;
 *   - policies / versions / assignments are tenant-isolated by RLS;
 *   - audience targeting resolves only against the caller's own roster.
 *
 * Like the tenant-isolation suite, this needs a real PostgreSQL (DATABASE_URL)
 * whose role is NOT superuser / BYPASSRLS, and is skipped when DATABASE_URL is
 * unset so CI can opt in. NOTE: because policy_versions are append-only, this
 * suite intentionally does NOT delete its orgs in teardown (the trigger would
 * block the cascade); it uses unique slugs per run so rows never collide.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma, provisionOrganization, withOrg } from "../index";

function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const hasDb = !!process.env.DATABASE_URL;

// Inline mirror of apps/web `audienceWhere` (that module lives in the web app
// and cannot be imported here). Kept trivially small on purpose.
function audienceWhere(type: "ALL" | "DEPARTMENT" | "LOCATION", value: string | null) {
  if (type === "DEPARTMENT") return { department: value };
  if (type === "LOCATION") return { location: value };
  return {};
}

describe.skipIf(!hasDb)("policy versioning", () => {
  let orgAId: string;
  let orgBId: string;

  beforeAll(async () => {
    const a = await provisionOrganization({
      organizationName: "Policy Org A",
      organizationSlug: uniqueSlug("pol-a"),
      adminEmail: `admin-${uniqueSlug("a")}@example.com`,
    });
    const b = await provisionOrganization({
      organizationName: "Policy Org B",
      organizationSlug: uniqueSlug("pol-b"),
      adminEmail: `admin-${uniqueSlug("b")}@example.com`,
    });
    orgAId = a.organizationId;
    orgBId = b.organizationId;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("publishing a second time creates v2; v1 stays byte-for-byte unchanged", async () => {
    const { policyId, v1Id } = await withOrg(orgAId, async (db) => {
      const policy = await db.policy.create({
        data: { organizationId: orgAId, name: uniqueSlug("Code of Conduct") },
      });
      const v1 = await db.policyVersion.create({
        data: {
          organizationId: orgAId,
          policyId: policy.id,
          versionNumber: 1,
          contentType: "RICH_TEXT",
          body: "Original v1 text — canonical.",
          effectiveDate: new Date("2026-01-01"),
        },
      });
      return { policyId: policy.id, v1Id: v1.id };
    });

    const v2 = await withOrg(orgAId, (db) =>
      db.policyVersion.create({
        data: {
          organizationId: orgAId,
          policyId,
          versionNumber: 2,
          contentType: "RICH_TEXT",
          body: "Revised v2 text.",
          effectiveDate: new Date("2026-06-01"),
        },
      }),
    );
    expect(v2.versionNumber).toBe(2);

    // v1 remains retrievable and unchanged after v2 exists.
    const v1After = await withOrg(orgAId, (db) =>
      db.policyVersion.findUnique({ where: { id: v1Id } }),
    );
    expect(v1After?.body).toBe("Original v1 text — canonical.");
    expect(v1After?.versionNumber).toBe(1);
  });

  it("a published version cannot be updated (append-only trigger)", async () => {
    const v = await withOrg(orgAId, async (db) => {
      const policy = await db.policy.create({
        data: { organizationId: orgAId, name: uniqueSlug("Immutable") },
      });
      return db.policyVersion.create({
        data: {
          organizationId: orgAId,
          policyId: policy.id,
          versionNumber: 1,
          contentType: "RICH_TEXT",
          body: "frozen",
          effectiveDate: new Date("2026-01-01"),
        },
      });
    });

    await expect(
      withOrg(orgAId, (db) =>
        db.policyVersion.update({
          where: { id: v.id },
          data: { body: "tampered" },
        }),
      ),
    ).rejects.toThrow(/append-only/);

    // Content is still the original.
    const after = await withOrg(orgAId, (db) =>
      db.policyVersion.findUnique({ where: { id: v.id } }),
    );
    expect(after?.body).toBe("frozen");
  });

  it("a published version cannot be deleted (append-only trigger)", async () => {
    const v = await withOrg(orgAId, async (db) => {
      const policy = await db.policy.create({
        data: { organizationId: orgAId, name: uniqueSlug("Undeletable") },
      });
      return db.policyVersion.create({
        data: {
          organizationId: orgAId,
          policyId: policy.id,
          versionNumber: 1,
          contentType: "RICH_TEXT",
          body: "permanent",
          effectiveDate: new Date("2026-01-01"),
        },
      });
    });

    await expect(
      withOrg(orgAId, (db) => db.policyVersion.delete({ where: { id: v.id } })),
    ).rejects.toThrow(/append-only/);

    const after = await withOrg(orgAId, (db) =>
      db.policyVersion.findUnique({ where: { id: v.id } }),
    );
    expect(after?.id).toBe(v.id);
  });

  it("policies and versions created in org-A are invisible from org-B", async () => {
    await withOrg(orgAId, async (db) => {
      const policy = await db.policy.create({
        data: { organizationId: orgAId, name: uniqueSlug("Org-A only") },
      });
      await db.policyVersion.create({
        data: {
          organizationId: orgAId,
          policyId: policy.id,
          versionNumber: 1,
          contentType: "RICH_TEXT",
          body: "secret",
          effectiveDate: new Date("2026-01-01"),
        },
      });
    });

    const policiesFromB = await withOrg(orgBId, (db) => db.policy.findMany());
    const versionsFromB = await withOrg(orgBId, (db) =>
      db.policyVersion.findMany({ where: { body: "secret" } }),
    );
    expect(policiesFromB).toHaveLength(0);
    expect(versionsFromB).toHaveLength(0);
  });

  it("audience targeting resolves only against the caller's own roster", async () => {
    // Org-A roster: Alice (Engineering), Bob (Sales). Org-B: Carol (Engineering).
    await withOrg(orgAId, (db) =>
      db.employee.createMany({
        data: [
          {
            organizationId: orgAId,
            firstName: "Alice",
            lastName: "Eng",
            workEmail: `alice-${uniqueSlug("a")}@ex.com`,
            department: "Engineering",
          },
          {
            organizationId: orgAId,
            firstName: "Bob",
            lastName: "Sales",
            workEmail: `bob-${uniqueSlug("a")}@ex.com`,
            department: "Sales",
          },
        ],
      }),
    );
    await withOrg(orgBId, (db) =>
      db.employee.create({
        data: {
          organizationId: orgBId,
          firstName: "Carol",
          lastName: "Eng",
          workEmail: `carol-${uniqueSlug("b")}@ex.com`,
          department: "Engineering",
        },
      }),
    );

    // Publish a version in org-A and target it at the Engineering department.
    const versionId = await withOrg(orgAId, async (db) => {
      const policy = await db.policy.create({
        data: { organizationId: orgAId, name: uniqueSlug("Eng policy") },
      });
      const version = await db.policyVersion.create({
        data: {
          organizationId: orgAId,
          policyId: policy.id,
          versionNumber: 1,
          contentType: "RICH_TEXT",
          body: "for engineers",
          effectiveDate: new Date("2026-01-01"),
        },
      });
      await db.assignment.create({
        data: {
          organizationId: orgAId,
          policyVersionId: version.id,
          audienceType: "DEPARTMENT",
          audienceValue: "Engineering",
        },
      });
      return version.id;
    });

    // Resolve from org-A: only Alice, never org-B's Carol.
    const resolved = await withOrg(orgAId, async (db) => {
      const assignments = await db.assignment.findMany({
        where: { policyVersionId: versionId },
      });
      return db.employee.findMany({
        where: {
          employmentStatus: "ACTIVE",
          OR: assignments.map((a) => audienceWhere(a.audienceType, a.audienceValue)),
        },
      });
    });
    const names = resolved.map((e) => e.firstName);
    expect(names).toContain("Alice");
    expect(names).not.toContain("Bob");
    expect(names).not.toContain("Carol");
  });
});
