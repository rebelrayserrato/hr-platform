"use server";

import { revalidatePath } from "next/cache";

import { parseEmployeeCsv } from "@/lib/csv";
import {
  DuplicateEmployeeError,
  createEmployee,
  importEmployees,
  setEmploymentStatus,
  updateEmployee,
} from "@/lib/data";
import { requireAdmin } from "@/lib/rbac";
import {
  createEmployeeSchema,
  employmentStatusSchema,
  updateEmployeeSchema,
} from "@/lib/validation";

export interface FormState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

function employeeFields(formData: FormData) {
  return {
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    workEmail: formData.get("workEmail"),
    department: formData.get("department") ?? "",
    location: formData.get("location") ?? "",
    jurisdiction: formData.get("jurisdiction") ?? "",
  };
}

// --- Manual add (RAYAAAA-13: add an employee manually) ---------------------
export async function addEmployeeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { organizationId } = await requireAdmin();
  const parsed = createEmployeeSchema.safeParse(employeeFields(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  try {
    await createEmployee(organizationId, parsed.data);
  } catch (err) {
    if (err instanceof DuplicateEmployeeError) {
      return { error: err.message, fieldErrors: { workEmail: [err.message] } };
    }
    throw err;
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Employee added." };
}

// --- Edit (RAYAAAA-13: edit an employee manually) -------------------------
export async function editEmployeeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { organizationId } = await requireAdmin();
  const employeeId = String(formData.get("employeeId") ?? "");
  const parsed = updateEmployeeSchema.safeParse({
    ...employeeFields(formData),
    employmentStatus: formData.get("employmentStatus"),
  });
  if (!employeeId || !parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.success ? undefined : parsed.error.flatten().fieldErrors,
    };
  }
  try {
    const updated = await updateEmployee(organizationId, employeeId, parsed.data);
    if (!updated) return { error: "Employee not found." };
  } catch (err) {
    if (err instanceof DuplicateEmployeeError) {
      return { error: err.message, fieldErrors: { workEmail: [err.message] } };
    }
    throw err;
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Employee updated." };
}

// --- Deactivate / reactivate (RAYAAAA-13: deactivate an employee) ----------
export async function setStatusAction(formData: FormData): Promise<void> {
  const { organizationId } = await requireAdmin();
  const employeeId = String(formData.get("employeeId") ?? "");
  const parsed = employmentStatusSchema.safeParse(formData.get("employmentStatus"));
  if (!employeeId || !parsed.success) return;
  await setEmploymentStatus(organizationId, employeeId, parsed.data);
  revalidatePath("/dashboard");
}

// --- CSV import (RAYAAAA-13: import a CSV; malformed rows reported) ---------
export interface ImportState {
  ran?: boolean;
  created?: number;
  skipped?: { workEmail: string; reason: string }[];
  rowErrors?: { line: number; message: string }[];
  error?: string;
}

export async function importCsvAction(
  _prev: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const { organizationId } = await requireAdmin();
  const text = String(formData.get("csv") ?? "");
  if (text.trim() === "") return { error: "Paste CSV content first." };

  const { valid, errors } = parseEmployeeCsv(text);
  const result =
    valid.length > 0
      ? await importEmployees(
          organizationId,
          valid.map((v) => v.data),
        )
      : { created: 0, skipped: [] };

  revalidatePath("/dashboard");
  return {
    ran: true,
    created: result.created,
    skipped: result.skipped,
    rowErrors: errors,
  };
}
