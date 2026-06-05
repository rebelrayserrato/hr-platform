"use server";

import { revalidatePath } from "next/cache";

import { createEmployee, setTaskStatus } from "@/lib/data";
import { requireActiveOrgId } from "@/lib/org";
import { createEmployeeSchema, updateTaskSchema } from "@/lib/validation";

export interface AddEmployeeState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

export async function addEmployeeAction(
  _prev: AddEmployeeState,
  formData: FormData,
): Promise<AddEmployeeState> {
  const organizationId = await requireActiveOrgId();

  const parsed = createEmployeeSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    workEmail: formData.get("workEmail"),
    title: formData.get("title") ?? "",
    startDate: formData.get("startDate") ?? "",
  });
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  await createEmployee(organizationId, parsed.data);
  revalidatePath("/onboarding");
  return { ok: true };
}

export async function toggleTaskAction(formData: FormData): Promise<void> {
  const organizationId = await requireActiveOrgId();
  const taskId = String(formData.get("taskId") ?? "");
  const employeeId = String(formData.get("employeeId") ?? "");

  const parsed = updateTaskSchema.safeParse({ status: formData.get("status") });
  if (!taskId || !parsed.success) return;

  await setTaskStatus(organizationId, taskId, parsed.data);
  revalidatePath("/onboarding");
  if (employeeId) revalidatePath(`/onboarding/${employeeId}`);
}
