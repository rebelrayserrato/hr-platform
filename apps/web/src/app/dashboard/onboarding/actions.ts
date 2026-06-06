"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/rbac";
import { setTaskStatus } from "@/lib/onboarding-data";
import { updateTaskSchema } from "@/lib/validation";

/**
 * Toggle a checklist task's status. Admin-only (matches the roster). Re-derives
 * progress on the next render, so the employee's onboarding state flips to
 * ACTIVE once the final task is marked done.
 */
export async function toggleTaskAction(formData: FormData): Promise<void> {
  const ctx = await requireAdmin();
  const taskId = String(formData.get("taskId") ?? "");
  const employeeId = String(formData.get("employeeId") ?? "");

  const parsed = updateTaskSchema.safeParse({ status: formData.get("status") });
  if (!taskId || !parsed.success) return;

  await setTaskStatus(ctx.organizationId, taskId, parsed.data);
  revalidatePath("/dashboard/onboarding");
  if (employeeId) revalidatePath(`/dashboard/onboarding/${employeeId}`);
}
