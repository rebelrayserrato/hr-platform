// Tenant-scoped data access for the onboarding tracker. Every function takes an
// `organizationId` and routes through `withOrg`, so RLS confines all queries to
// that tenant. Nothing here touches the raw Prisma client.
import "server-only";

import { withOrg } from "@hr/db";
import type { Employee, OnboardingTask } from "@hr/db";

import {
  DEFAULT_ONBOARDING_TASKS,
  computeProgress,
  statusForProgress,
} from "./onboarding";
import type { OnboardingProgress } from "./onboarding";
import type { CreateEmployeeInput, UpdateTaskInput } from "./validation";

export interface EmployeeWithProgress {
  employee: Employee;
  progress: OnboardingProgress;
}

/** List employees in the tenant, each with onboarding completion stats. */
export function listEmployeesWithProgress(
  organizationId: string,
): Promise<EmployeeWithProgress[]> {
  return withOrg(organizationId, async (db) => {
    const employees = await db.employee.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: { onboardingTasks: { select: { status: true } } },
    });
    return employees.map(({ onboardingTasks, ...employee }) => ({
      employee,
      progress: computeProgress(onboardingTasks),
    }));
  });
}

export interface EmployeeDetail {
  employee: Employee;
  tasks: OnboardingTask[];
  progress: OnboardingProgress;
}

/** Fetch one employee with the full checklist, or `null` if not in the tenant. */
export function getEmployeeDetail(
  organizationId: string,
  employeeId: string,
): Promise<EmployeeDetail | null> {
  return withOrg(organizationId, async (db) => {
    const employee = await db.employee.findUnique({ where: { id: employeeId } });
    if (!employee) return null;
    const tasks = await db.onboardingTask.findMany({
      where: { employeeId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    return { employee, tasks, progress: computeProgress(tasks) };
  });
}

/** Create an employee and seed the default onboarding checklist atomically. */
export function createEmployee(
  organizationId: string,
  input: CreateEmployeeInput,
): Promise<Employee> {
  return withOrg(organizationId, async (db) => {
    const employee = await db.employee.create({
      data: {
        organizationId,
        firstName: input.firstName,
        lastName: input.lastName,
        workEmail: input.workEmail,
        title: input.title,
        startDate: input.startDate ? new Date(input.startDate) : null,
      },
    });
    await db.onboardingTask.createMany({
      data: DEFAULT_ONBOARDING_TASKS.map((task, position) => ({
        organizationId,
        employeeId: employee.id,
        title: task.title,
        description: task.description,
        position,
      })),
    });
    return employee;
  });
}

/**
 * Set a task's status. Stamps/clears `completedAt`. Returns `null` when the task
 * is not in the tenant (so callers can 404 rather than leak existence).
 */
export function setTaskStatus(
  organizationId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<OnboardingTask | null> {
  return withOrg(organizationId, async (db) => {
    const existing = await db.onboardingTask.findUnique({ where: { id: taskId } });
    if (!existing) return null;
    return db.onboardingTask.update({
      where: { id: taskId },
      data: {
        status: input.status,
        completedAt: input.status === "DONE" ? new Date() : null,
      },
    });
  });
}
