/**
 * Cross-tenant RLS isolation test.
 *
 * Proves that `withOrg` scopes every query to a single tenant: an employee
 * created in org-A is completely invisible when using an org-B context, even
 * though both rows live in the same table.
 *
 * Uses two separate Prisma clients:
 *   - `adminClient`  — the superuser (hr), used only for seed/teardown.
 *   - `appClient`    — the least-privilege hr_app role. This role is NOT a
 *                      superuser, so PostgreSQL enforces RLS against it. This
 *                      is the same setup as production.
 *
 * Requires DATABASE_URL (superuser) and APP_DATABASE_URL (app role) env vars.
 * The test is skipped when DATABASE_URL is unset.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaClient } from "@prisma/client";
import { prisma, withOrg } from "../index";

// ---------------------------------------------------------------------------
// App-role client factory
// ---------------------------------------------------------------------------

function makeAppClient(): PrismaClient {
  const appUrl =
    process.env.APP_DATABASE_URL ??
    // Default: same host as DATABASE_URL but with hr_app credentials.
    (process.env.DATABASE_URL ?? "").replace(
      /\/\/[^@]+@/,
      "//hr_app:hr_app@",
    );
  return new PrismaClient({ datasources: { db: { url: appUrl } } });
}

/**
 * Run `fn` inside a transaction that first sets `app.current_org` to
 * `organizationId` (mirrors the production `withOrg` wrapper, but uses the
 * given client so we can test with the app role).
 */
async function withOrgOnClient<T>(
  client: PrismaClient,
  organizationId: string,
  fn: (tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0]) => Promise<T>,
): Promise<T> {
  return client.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_org', ${organizationId}, true)`;
    return fn(tx);
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function uniqueSlug(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("tenant RLS isolation", () => {
  let orgAId: string;
  let orgBId: string;
  let appClient: PrismaClient;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) return;

    appClient = makeAppClient();

    // Seed orgs via the superuser client (bypasses RLS — allowed for seeding).
    const orgA = await prisma.organization.create({
      data: { name: "Org Alpha", slug: uniqueSlug("alpha") },
    });
    const orgB = await prisma.organization.create({
      data: { name: "Org Beta", slug: uniqueSlug("beta") },
    });
    orgAId = orgA.id;
    orgBId = orgB.id;
  });

  afterAll(async () => {
    if (!orgAId || !orgBId) return;
    await prisma.organization.deleteMany({
      where: { id: { in: [orgAId, orgBId] } },
    });
    await prisma.$disconnect();
    await appClient?.$disconnect();
  });

  it("employee created in org-A is invisible from org-B context", async () => {
    if (!process.env.DATABASE_URL) {
      console.warn("DATABASE_URL not set — skipping tenant isolation test");
      return;
    }

    // Create an employee inside org-A's tenant scope using the app role.
    await withOrgOnClient(appClient, orgAId, (tx) =>
      tx.employee.create({
        data: {
          organizationId: orgAId,
          firstName: "Alice",
          lastName: "Alpha",
          workEmail: `alice@${uniqueSlug("example")}.com`,
        },
      }),
    );

    // Read employees through org-B's tenant scope — RLS must return empty.
    const visibleFromOrgB = await withOrgOnClient(appClient, orgBId, (tx) =>
      tx.employee.findMany(),
    );

    expect(visibleFromOrgB).toHaveLength(0);
  });

  it("org-A context cannot read org-B employees", async () => {
    if (!process.env.DATABASE_URL) return;

    // Seed an employee in org-B.
    await withOrgOnClient(appClient, orgBId, (tx) =>
      tx.employee.create({
        data: {
          organizationId: orgBId,
          firstName: "Bob",
          lastName: "Beta",
          workEmail: `bob@${uniqueSlug("example")}.com`,
        },
      }),
    );

    // Confirm org-A only sees its own employee (Alice), not Bob.
    const fromOrgA = await withOrgOnClient(appClient, orgAId, (tx) =>
      tx.employee.findMany(),
    );
    const names = fromOrgA.map((e) => e.firstName);
    expect(names).toContain("Alice");
    expect(names).not.toContain("Bob");
  });

  it("withOrg rejects an invalid organizationId", () => {
    expect(() => withOrg("../../bad!", () => Promise.resolve(null))).toThrow(
      "invalid organizationId",
    );
  });
});
