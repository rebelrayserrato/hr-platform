// Tenant-scoped data access for the onboarding tracker (RAYAAAA-4). Every
// function takes an `organizationId` and routes through `withOrg`, so RLS
// confines all queries to that tenant. Nothing here touches the raw client.
//
// Kept separate from lib/data.ts (the canonical roster, RAYAAAA-13) so the
// onboarding slice stays additive and doesn't alter the roster create path.
import "server-only";

import { Prisma, withOrg } from "@hr/db";
import type { Employee, OnboardingTask } from "@hr/db";

import { syncEmployeePolicyTasks } from "./acknowledgements";
import {
  DEFAULT_ONBOARDING_TASKS,
  computeProgress,
  deriveOnboardingState,
} from "./onboarding";
import type { OnboardingProgress, OnboardingState } from "./onboarding";
import type { UpdateTaskInput } from "./validation";

/**
 * Ensure an employee has a checklist, seeding the 6 default tasks the first time
 * (idempotent). v0 seeds lazily on first access so every employee — including
 * the pre-existing roster and CSV imports — gets a checklist without coupling
 * onboarding into the roster create path. Same observable result as the spec's
 * "create employee → auto-assigned checklist". Runs inside the caller's tx.
 */
async function ensureChecklist(
  db: Prisma.TransactionClient,
  organizationId: string,
  employeeId: string,
): Promise<void> {
  const existing = await db.onboardingTask.count({ where: { employeeId } });
  if (existing > 0) return;
  await db.onboardingTask.createMany({
    data: DEFAULT_ONBOARDING_TASKS.map((task, position) => ({
      organizationId,
      employeeId,
      title: task.title,
      description: task.description,
      position,
    })),
  });
}

export interface EmployeeOnboarding {
  employee: Employee;
  progress: OnboardingProgress;
  state: OnboardingState;
}

/** List the roster, each with checklist progress (seeding checklists as needed). */
export function listEmployeesWithOnboarding(
  organizationId: string,
): Promise<EmployeeOnboarding[]> {
  return withOrg(organizationId, async (db) => {
    const employees = await db.employee.findMany({
      orderBy: [{ createdAt: "desc" }],
    });
    for (const e of employees) {
      await ensureChecklist(db, organizationId, e.id);
      await syncEmployeePolicyTasks(db, organizationId, e);
    }

    const withTasks = await db.employee.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: { onboardingTasks: { select: { status: true } } },
    });
    return withTasks.map(({ onboardingTasks, ...employee }) => {
      const progress = computeProgress(onboardingTasks);
      return { employee, progress, state: deriveOnboardingState(progress) };
    });
  });
}

export interface OnboardingDetail {
  employee: Employee;
  tasks: OnboardingTask[];
  progress: OnboardingProgress;
  state: OnboardingState;
}

/** One employee with the full checklist (seeded on first access), or `null`. */
export function getOnboarding(
  organizationId: string,
  employeeId: string,
): Promise<OnboardingDetail | null> {
  return withOrg(organizationId, async (db) => {
    const employee = await db.employee.findUnique({ where: { id: employeeId } });
    if (!employee) return null;
    await ensureChecklist(db, organizationId, employeeId);
    await syncEmployeePolicyTasks(db, organizationId, employee);
    const tasks = await db.onboardingTask.findMany({
      where: { employeeId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    const progress = computeProgress(tasks);
    return { employee, tasks, progress, state: deriveOnboardingState(progress) };
  });
}

/**
 * Set a MANUAL task's status, stamping/clearing `completedAt`. Returns the task
 * (so the caller can revalidate the employee view), or `null` when the task is
 * not in the tenant. Policy-linked tasks (`policyVersionId` set) are refused:
 * their completion is DERIVED from a captured acknowledgement (RAYAAAA-22), so
 * an admin cannot hand-complete a "read the policy" item without the employee's
 * acknowledgement.
 */
export function setTaskStatus(
  organizationId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<OnboardingTask | null> {
  return withOrg(organizationId, async (db) => {
    const existing = await db.onboardingTask.findUnique({ where: { id: taskId } });
    if (!existing) return null;
    if (existing.policyVersionId) return existing; // derived; not hand-toggled.
    return db.onboardingTask.update({
      where: { id: taskId },
      data: {
        status: input.status,
        completedAt: input.status === "DONE" ? new Date() : null,
      },
    });
  });
}
