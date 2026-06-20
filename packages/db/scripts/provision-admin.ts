// Provision a named, least-privilege ADMIN for an EXISTING organization —
// without ever creating, printing, or transmitting a secret (RAYAAAA-50).
//
// Why this exists
// ----------------
// RAYAAAA-50 asks us to give a board member (`rayserrato16@gmail.com`) an admin
// login for the production website, delivered with ZERO secret transmission. The
// security method forbids handing over any shared/root/seed/dev-login secret and
// forbids putting any password/token in a ticket, comment, chat, or commit.
//
// This script does exactly the secret-free half of that:
//   - resolves an EXISTING organization (by id or slug) — it never creates a
//     tenant, never invents broad infra/root access;
//   - upserts the GLOBAL `users` identity row by email WITHOUT touching
//     `passwordHash` (so it neither sets nor clobbers any credential);
//   - upserts an `ADMIN` `Membership` binding that user to the org — the
//     least-privilege admin role the app supports (Role = ADMIN | EMPLOYEE).
//
// The provisioned account has NO password (`passwordHash` stays null), so the
// production `password` provider (packages/db/src/auth.ts) rejects login until
// the board member sets their own password through a self-service set-password /
// reset flow. That delivery step is intentionally NOT done here: the app has no
// self-service reset yet, and the delivery channel is a CTO decision tracked on
// RAYAAAA-50. This script is the provisioning primitive that decision will use.
//
// It is idempotent and re-runnable, so it can be run against current prod and
// re-run on Hostinger after the RAYAAAA-46 Postgres migration to re-verify the
// account carried over.
//
// Usage (operator console only — no secrets involved):
//   DATABASE_URL=... node --experimental-strip-types \
//     packages/db/scripts/provision-admin.ts \
//     --email rayserrato16@gmail.com --org-slug <prod-org-slug> [--name "Board Member"]
//
// Flags may also be passed as env vars: PROVISION_ADMIN_EMAIL,
// PROVISION_ADMIN_ORG_SLUG, PROVISION_ADMIN_ORG_ID, PROVISION_ADMIN_NAME.
// (Deliberately script-specific names so we never silently inherit a
// deployment's generic ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME bootstrap
// vars — this script must target an explicitly-chosen identity, and it never
// reads or sets a password at all.)
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface Args {
  email: string;
  orgSlug?: string;
  orgId?: string;
  name?: string;
}

function parseArgs(argv: string[]): Args {
  const flags: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const val =
        argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
      flags[key] = val;
    }
  }
  const email = flags.email ?? process.env.PROVISION_ADMIN_EMAIL ?? "";
  const orgSlug = flags["org-slug"] ?? process.env.PROVISION_ADMIN_ORG_SLUG;
  const orgId = flags["org-id"] ?? process.env.PROVISION_ADMIN_ORG_ID;
  const name = flags.name ?? process.env.PROVISION_ADMIN_NAME;
  return { email, orgSlug, orgId, name };
}

// Mirror of the @hr/db id-shape guard (tenant.ts / auth.ts) so we fail fast on
// anything that is not an id-shaped token before binding it into RLS config.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
// Conservative email sanity check — we only ever bind this as a Prisma
// parameter, never concatenate it into SQL.
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!EMAIL_PATTERN.test(args.email)) {
    throw new Error(
      "provision-admin: a valid --email (or PROVISION_ADMIN_EMAIL) is required, e.g. --email rayserrato16@gmail.com",
    );
  }
  if (!args.orgId && !args.orgSlug) {
    throw new Error(
      "provision-admin: one of --org-id / --org-slug (or PROVISION_ADMIN_ORG_ID / PROVISION_ADMIN_ORG_SLUG) is required. This script provisions into an EXISTING org; it never creates a tenant.",
    );
  }
  if (args.orgId && !ID_PATTERN.test(args.orgId)) {
    throw new Error("provision-admin: --org-id is not an id-shaped token");
  }

  // The `organizations` table has FORCE RLS gated on `app.current_org`, and
  // membership rows are tenant-scoped too, so the whole resolve-and-write path
  // runs in one transaction: resolve the org id (from --org-id, or by binding
  // --org-slug as a parameter), set `app.current_org` to it, then read/write
  // under that context.
  const result = await prisma.$transaction(async (tx) => {
    let orgId = args.orgId;
    if (!orgId && args.orgSlug) {
      // Resolve slug -> id with the slug bound as a parameter (never
      // concatenated). This succeeds when RLS admits the row — i.e. when run as
      // the DB owner/superuser, the expected operator context for provisioning.
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM organizations WHERE slug = ${args.orgSlug} LIMIT 1
      `;
      if (rows.length === 0) {
        throw new Error(
          `provision-admin: no organization found for slug "${args.orgSlug}". ` +
            `Pass --org-id explicitly, or confirm the prod org slug. (If RLS hid the row, run as the DB owner.)`,
        );
      }
      orgId = rows[0].id;
    }
    if (!orgId || !ID_PATTERN.test(orgId)) {
      throw new Error(
        "provision-admin: could not resolve a valid organization id",
      );
    }

    // SET LOCAL semantics: bind the tenant for this transaction so the
    // membership RLS WITH CHECK / USING policies admit this org's rows.
    await tx.$executeRaw`SELECT set_config('app.current_org', ${orgId}, true)`;

    // Confirm the org actually exists under this context (defends against a
    // bogus --org-id).
    const org = await tx.organization.findUnique({
      where: { id: orgId },
      select: { id: true, name: true, slug: true },
    });
    if (!org) {
      throw new Error(
        `provision-admin: organization "${orgId}" not found. This script never creates tenants; provision the org first.`,
      );
    }

    // GLOBAL identity table (no RLS). Upsert by email and DO NOT touch
    // passwordHash — we must never set or clobber a credential here. A new row
    // is created with passwordHash = null; an existing identity keeps whatever
    // it already authenticates with.
    const user = await tx.user.upsert({
      where: { email: args.email },
      update: { name: args.name ?? undefined },
      create: { email: args.email, name: args.name ?? null },
      select: { id: true, email: true, name: true, passwordHash: true },
    });

    // Bind ADMIN membership (least-privilege admin role). Idempotent.
    await tx.membership.upsert({
      where: {
        organizationId_userId: { organizationId: org.id, userId: user.id },
      },
      update: { role: "ADMIN" },
      create: { organizationId: org.id, userId: user.id, role: "ADMIN" },
    });

    return { org, user };
  });

  const { org, user } = result;
  const hasPassword = Boolean(user.passwordHash);

  console.log(
    "✓ Provisioned least-privilege ADMIN (no secret created or transmitted).",
  );
  console.log(`    org:    ${org.name} (${org.slug} / ${org.id})`);
  console.log(`    email:  ${user.email}`);
  console.log(`    role:   ADMIN`);
  console.log(
    `    login:  ${hasPassword ? "credential already set — account can sign in" : "NO password set (passwordHash is null)"}`,
  );
  if (!hasPassword) {
    console.log("");
    console.log(
      "  Next step (delivery): the board member must set their own password via a",
    );
    console.log(
      "  self-service set-password / reset flow to this email. Do NOT set or send a",
    );
    console.log(
      "  password from here. If no self-service reset exists yet, that flow is the",
    );
    console.log("  remaining blocker (RAYAAAA-50 / RAYAAAA-37 follow-up).");
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err instanceof Error ? err.message : err);
    await prisma.$disconnect();
    process.exit(1);
  });
