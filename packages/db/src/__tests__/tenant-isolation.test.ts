/**
 * Cross-tenant RLS isolation test (RAYAAAA-13 acceptance: "a user in org A
 * cannot read or mutate any record in org B").
 *
 * Proves that `withOrg` scopes every query to a single tenant: an employee
 * created in org-A is invisible — and immutable — from an org-B context, even
 * though both rows live in the same table. This is the database-layer guarantee
 * that backs the app-layer RBAC.
 *
 * Requires a real PostgreSQL instance (DATABASE_URL env var) whose connection
 * role is NOT a superuser and does NOT have BYPASSRLS — otherwise RLS is skipped
 * and the test would be meaningless. The test is skipped when DATABASE_URL is
 * unset so CI can opt in explicitly.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma, provisionOrganization, withOrg } from "../index";

function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("tenant RLS isolation", () => {
  let orgAId: string;
  let orgBId: string;

  beforeAll(async () => {
    // Provision two independent tenants through the sanctioned path (org
    // creation sets app.current_org to the new id so RLS admits the insert).
    const a = await provisionOrganization({
      organizationName: "Org Alpha",
      organizationSlug: uniqueSlug("alpha"),
      adminEmail: `admin-${uniqueSlug("a")}@example.com`,
    });
    const b = await provisionOrganization({
      organizationName: "Org Beta",
      organizationSlug: uniqueSlug("beta"),
      adminEmail: `admin-${uniqueSlug("b")}@example.com`,
    });
    orgAId = a.organizationId;
    orgBId = b.organizationId;
  });

  afterAll(async () => {
    // Raw deleteMany would be blocked by RLS; delete each org within its scope.
    for (const id of [orgAId, orgBId].filter(Boolean)) {
      await withOrg(id, (db) => db.organization.deleteMany({ where: { id } }));
    }
    await prisma.$disconnect();
  });

  it("an employee created in org-A is invisible from org-B", async () => {
    await withOrg(orgAId, (db) =>
      db.employee.create({
        data: {
          organizationId: orgAId,
          firstName: "Alice",
          lastName: "Alpha",
          workEmail: `alice@${uniqueSlug("ex")}.com`,
        },
      }),
    );

    const visibleFromB = await withOrg(orgBId, (db) => db.employee.findMany());
    expect(visibleFromB).toHaveLength(0);
  });

  it("org-A only ever sees its own employees", async () => {
    await withOrg(orgBId, (db) =>
      db.employee.create({
        data: {
          organizationId: orgBId,
          firstName: "Bob",
          lastName: "Beta",
          workEmail: `bob@${uniqueSlug("ex")}.com`,
        },
      }),
    );

    const fromA = await withOrg(orgAId, (db) => db.employee.findMany());
    const names = fromA.map((e) => e.firstName);
    expect(names).toContain("Alice");
    expect(names).not.toContain("Bob");
  });

  it("org-A cannot mutate an org-B employee", async () => {
    // Find Bob's id from within org-B's own scope...
    const [bob] = await withOrg(orgBId, (db) =>
      db.employee.findMany({ where: { firstName: "Bob" } }),
    );
    if (!bob) throw new Error("expected Bob to exist in org-B");

    // ...then attempt to update it from org-A. RLS makes the row invisible, so
    // the update matches zero rows (it does not throw, it simply affects none).
    const result = await withOrg(orgAId, (db) =>
      db.employee.updateMany({
        where: { id: bob.id },
        data: { lastName: "Hacked" },
      }),
    );
    expect(result.count).toBe(0);

    // Confirm Bob is untouched in org-B.
    const [stillBob] = await withOrg(orgBId, (db) =>
      db.employee.findMany({ where: { id: bob.id } }),
    );
    expect(stillBob?.lastName).toBe("Beta");
  });

  it("withOrg rejects an invalid organizationId", () => {
    expect(() => withOrg("../../bad!", () => Promise.resolve(null))).toThrow(
      "invalid organizationId",
    );
  });
});
