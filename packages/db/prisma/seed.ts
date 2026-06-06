// Seed a demo tenant for local development (RAYAAAA-13 tenant foundation).
//
// Creates a stable demo organization with one ADMIN and one EMPLOYEE login
// identity plus a small roster, so the dev-login provider and the admin/employee
// views work out of the box. Prints the org id for the optional unauthenticated
// DEMO_ORG_ID fallback (see apps/web/src/lib/org.ts).
//
// It writes through the same RLS contract as the app: every insert runs inside
// a transaction with `app.current_org` set, so the tenant_isolation policies
// pass. Re-running is safe (idempotent upserts).
import { PrismaClient } from "@prisma/client";

import { hashPassword } from "../src/password";

const prisma = new PrismaClient();

// Stable ids so the demo org/users survive re-seeds and the printed DEMO_ORG_ID
// stays valid. All satisfy the id-shape guard in @hr/db (withOrg).
const DEMO_ORG_ID = "demo_org_seed";
const ADMIN_USER_ID = "demo_admin_seed";
const ADMIN_EMAIL = "admin@demo.test";
const EMPLOYEE_USER_ID = "demo_employee_seed";
const EMPLOYEE_EMAIL = "casey@demo.test";
// Local-only demo password so the production `password` provider is testable
// without dev-login. NOT a secret — these accounts only exist on dev databases.
const DEMO_PASSWORD = "demo-password-123";

async function main() {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  await prisma.$transaction(async (tx) => {
    // Bind the tenant for this transaction so RLS WITH CHECK passes on insert.
    await tx.$executeRaw`SELECT set_config('app.current_org', ${DEMO_ORG_ID}, true)`;

    await tx.organization.upsert({
      where: { id: DEMO_ORG_ID },
      update: {},
      create: { id: DEMO_ORG_ID, name: "Demo Co", slug: "demo-co" },
    });

    // `users` is the global identity table (no RLS).
    await tx.user.upsert({
      where: { id: ADMIN_USER_ID },
      update: { passwordHash },
      create: {
        id: ADMIN_USER_ID,
        email: ADMIN_EMAIL,
        name: "Demo Admin",
        passwordHash,
      },
    });
    await tx.user.upsert({
      where: { id: EMPLOYEE_USER_ID },
      update: { passwordHash },
      create: {
        id: EMPLOYEE_USER_ID,
        email: EMPLOYEE_EMAIL,
        name: "Casey Employee",
        passwordHash,
      },
    });

    await tx.membership.upsert({
      where: { organizationId_userId: { organizationId: DEMO_ORG_ID, userId: ADMIN_USER_ID } },
      update: { role: "ADMIN" },
      create: { organizationId: DEMO_ORG_ID, userId: ADMIN_USER_ID, role: "ADMIN" },
    });
    await tx.membership.upsert({
      where: { organizationId_userId: { organizationId: DEMO_ORG_ID, userId: EMPLOYEE_USER_ID } },
      update: { role: "EMPLOYEE" },
      create: { organizationId: DEMO_ORG_ID, userId: EMPLOYEE_USER_ID, role: "EMPLOYEE" },
    });

    // A couple of roster rows. Casey's workEmail matches the EMPLOYEE login so
    // the self-service "my record" view resolves.
    await tx.employee.upsert({
      where: { organizationId_workEmail: { organizationId: DEMO_ORG_ID, workEmail: EMPLOYEE_EMAIL } },
      update: {},
      create: {
        organizationId: DEMO_ORG_ID,
        firstName: "Casey",
        lastName: "Employee",
        workEmail: EMPLOYEE_EMAIL,
        department: "Engineering",
        location: "Austin, TX",
        jurisdiction: "US-TX",
      },
    });
    await tx.employee.upsert({
      where: { organizationId_workEmail: { organizationId: DEMO_ORG_ID, workEmail: "jordan@demo.test" } },
      update: {},
      create: {
        organizationId: DEMO_ORG_ID,
        firstName: "Jordan",
        lastName: "Lee",
        workEmail: "jordan@demo.test",
        department: "People Ops",
        jurisdiction: "US-CA",
      },
    });
  });

  console.log("Seeded demo tenant.");
  console.log(`  Add this to your .env:  DEMO_ORG_ID="${DEMO_ORG_ID}"`);
  console.log(`  Password login (production provider, all envs):`);
  console.log(`    admin    → ${ADMIN_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`    employee → ${EMPLOYEE_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  Dev-login (email only, AUTH_DEV_LOGIN=true, non-prod): same emails.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
