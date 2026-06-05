// Tenant-scoped data access for the employee roster (RAYAAAA-13). Every function
// takes an `organizationId` and routes through `withOrg`, so RLS confines all
// queries to that tenant. Nothing here touches the raw Prisma client.
import "server-only";

import { Prisma, withOrg } from "@hr/db";
import type { Employee } from "@hr/db";

import type { CsvEmployeeRow } from "./csv";
import type {
  CreateEmployeeInput,
  EmploymentStatusInput,
  UpdateEmployeeInput,
} from "./validation";

/** Thrown when a workEmail already exists on the tenant's roster. */
export class DuplicateEmployeeError extends Error {
  constructor(public workEmail: string) {
    super(`An employee with email ${workEmail} already exists.`);
    this.name = "DuplicateEmployeeError";
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

/** List the tenant's roster, newest first. */
export function listEmployees(organizationId: string): Promise<Employee[]> {
  return withOrg(organizationId, (db) =>
    db.employee.findMany({ orderBy: [{ createdAt: "desc" }] }),
  );
}

/** Fetch one employee by id, or `null` if not in the tenant. */
export function getEmployee(
  organizationId: string,
  employeeId: string,
): Promise<Employee | null> {
  return withOrg(organizationId, (db) =>
    db.employee.findUnique({ where: { id: employeeId } }),
  );
}

/**
 * Fetch the employee whose workEmail matches `email`, scoped to the tenant.
 * Backs the employee self-service view (a signed-in employee resolves their own
 * record by their login email).
 */
export function getEmployeeByEmail(
  organizationId: string,
  email: string,
): Promise<Employee | null> {
  return withOrg(organizationId, (db) =>
    db.employee.findUnique({
      where: {
        organizationId_workEmail: {
          organizationId,
          workEmail: email.toLowerCase(),
        },
      },
    }),
  );
}

/**
 * Provision a login identity for a roster member inside an existing tenant
 * transaction: upsert the global `User` by email and ensure an EMPLOYEE
 * membership. An existing membership (e.g. an ADMIN) is left untouched so we
 * never downgrade a role. This is what lets an imported/added employee sign in
 * and reach their own record.
 */
async function ensureEmployeeIdentity(
  db: Prisma.TransactionClient,
  organizationId: string,
  workEmail: string,
  displayName: string,
): Promise<void> {
  const user = await db.user.upsert({
    where: { email: workEmail },
    update: {},
    create: { email: workEmail, name: displayName },
  });
  await db.membership.upsert({
    where: { organizationId_userId: { organizationId, userId: user.id } },
    update: {},
    create: { organizationId, userId: user.id, role: "EMPLOYEE" },
  });
}

/** Create one employee + their login identity. Throws DuplicateEmployeeError. */
export function createEmployee(
  organizationId: string,
  input: CreateEmployeeInput,
): Promise<Employee> {
  return withOrg(organizationId, async (db) => {
    try {
      const employee = await db.employee.create({
        data: {
          organizationId,
          firstName: input.firstName,
          lastName: input.lastName,
          workEmail: input.workEmail,
          department: input.department,
          location: input.location,
          jurisdiction: input.jurisdiction,
        },
      });
      await ensureEmployeeIdentity(
        db,
        organizationId,
        employee.workEmail,
        `${employee.firstName} ${employee.lastName}`.trim(),
      );
      return employee;
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicateEmployeeError(input.workEmail);
      throw err;
    }
  });
}

/** Update an employee's fields (including employment status). */
export function updateEmployee(
  organizationId: string,
  employeeId: string,
  input: UpdateEmployeeInput,
): Promise<Employee | null> {
  return withOrg(organizationId, async (db) => {
    const existing = await db.employee.findUnique({ where: { id: employeeId } });
    if (!existing) return null;
    try {
      return await db.employee.update({
        where: { id: employeeId },
        data: {
          firstName: input.firstName,
          lastName: input.lastName,
          workEmail: input.workEmail,
          department: input.department ?? null,
          location: input.location ?? null,
          jurisdiction: input.jurisdiction ?? null,
          employmentStatus: input.employmentStatus,
        },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicateEmployeeError(input.workEmail);
      throw err;
    }
  });
}

/** Set an employee's employment status (deactivate / reactivate). */
export function setEmploymentStatus(
  organizationId: string,
  employeeId: string,
  status: EmploymentStatusInput,
): Promise<Employee | null> {
  return withOrg(organizationId, async (db) => {
    const existing = await db.employee.findUnique({ where: { id: employeeId } });
    if (!existing) return null;
    return db.employee.update({
      where: { id: employeeId },
      data: { employmentStatus: status },
    });
  });
}

export interface ImportResult {
  created: number;
  /** Rows skipped because the email already exists, with the reason. */
  skipped: { workEmail: string; reason: string }[];
}

/**
 * Bulk-create employees from already-validated CSV rows. Duplicate work emails
 * (within the tenant or within the batch) are skipped and reported, never
 * silently dropped. Each created employee also gets a login identity.
 */
export function importEmployees(
  organizationId: string,
  rows: CsvEmployeeRow[],
): Promise<ImportResult> {
  return withOrg(organizationId, async (db) => {
    const result: ImportResult = { created: 0, skipped: [] };
    const seen = new Set<string>();

    for (const row of rows) {
      const email = row.workEmail;
      if (seen.has(email)) {
        result.skipped.push({ workEmail: email, reason: "duplicate row in file" });
        continue;
      }
      seen.add(email);
      try {
        const employee = await db.employee.create({
          data: {
            organizationId,
            firstName: row.firstName,
            lastName: row.lastName,
            workEmail: email,
            department: row.department,
            location: row.location,
            jurisdiction: row.jurisdiction,
          },
        });
        await ensureEmployeeIdentity(
          db,
          organizationId,
          employee.workEmail,
          `${employee.firstName} ${employee.lastName}`.trim(),
        );
        result.created += 1;
      } catch (err) {
        if (isUniqueViolation(err)) {
          result.skipped.push({ workEmail: email, reason: "already on roster" });
        } else {
          throw err;
        }
      }
    }
    return result;
  });
}
