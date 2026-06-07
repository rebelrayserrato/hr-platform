"use server";

import { revalidatePath } from "next/cache";

import { recordAcknowledgement } from "@/lib/acknowledgements";
import { getEmployeeByEmail } from "@/lib/data";
import { requireOrgContext } from "@/lib/rbac";
import { requestMeta } from "@/lib/request-meta";
import { acknowledgePolicySchema } from "@/lib/validation";

export interface AckFormState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

/**
 * Capture the signed-in employee's acknowledgement of a policy version
 * (RAYAAAA-22). The employee is resolved from their session email within their
 * own org, and the version must be targeted at them — both enforced server-side,
 * so this can never acknowledge another tenant's or another employee's policy.
 */
export async function acknowledgeAction(
  _prev: AckFormState,
  formData: FormData,
): Promise<AckFormState> {
  const ctx = await requireOrgContext();
  const employee = await getEmployeeByEmail(ctx.organizationId, ctx.email);
  if (!employee) {
    return { error: "No employee record is linked to your account." };
  }

  const parsed = acknowledgePolicySchema.safeParse({
    policyVersionId: formData.get("policyVersionId"),
    typedName: formData.get("typedName"),
    affirm: formData.get("affirm"),
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const result = await recordAcknowledgement(
    ctx.organizationId,
    employee,
    parsed.data,
    await requestMeta(),
    ctx.email,
  );
  if (!result.ok) {
    return { error: "This policy is not assigned to you." };
  }

  revalidatePath("/me/policies");
  revalidatePath(`/me/policies/${parsed.data.policyVersionId}`);
  return {
    ok: true,
    message: result.alreadyAcknowledged
      ? "You have already acknowledged this version."
      : "Acknowledgement recorded.",
  };
}
