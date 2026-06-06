"use server";

import { revalidatePath } from "next/cache";

import {
  DuplicatePolicyError,
  createAssignment,
  createPolicyWithFirstVersion,
  publishVersion,
} from "@/lib/policies";
import { requireAdmin } from "@/lib/rbac";
import {
  createAssignmentSchema,
  createPolicySchema,
  publishVersionSchema,
} from "@/lib/validation";

export interface FormState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

// ~10 MiB of binary PDF. Enforced before base64-encoding so a large upload
// never balloons in memory past this bound.
const MAX_PDF_BYTES = 10 * 1024 * 1024;

interface VersionFields {
  contentType: FormDataEntryValue | null;
  body: string;
  effectiveDate: FormDataEntryValue | null;
  pdfBase64?: string;
  pdfFilename?: string;
  tooLarge?: boolean;
}

// Pull the shared version-content fields out of a (multipart) form. An uploaded
// PDF is converted to base64 here so the zod schema stays a pure contract.
async function versionFields(formData: FormData): Promise<VersionFields> {
  const fields: VersionFields = {
    contentType: formData.get("contentType"),
    body: String(formData.get("body") ?? ""),
    effectiveDate: formData.get("effectiveDate"),
  };
  const file = formData.get("pdf");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PDF_BYTES) {
      fields.tooLarge = true;
      return fields;
    }
    fields.pdfBase64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    fields.pdfFilename = file.name;
  }
  return fields;
}

// --- Create a policy + publish v1 ------------------------------------------
export async function createPolicyAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { organizationId, email } = await requireAdmin();
  const fields = await versionFields(formData);
  if (fields.tooLarge) return { error: "PDF exceeds the 10 MB limit." };

  const parsed = createPolicySchema.safeParse({
    name: formData.get("name"),
    contentType: fields.contentType,
    body: fields.body,
    pdfBase64: fields.pdfBase64,
    pdfFilename: fields.pdfFilename,
    effectiveDate: fields.effectiveDate,
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  try {
    await createPolicyWithFirstVersion(organizationId, parsed.data, email);
  } catch (err) {
    if (err instanceof DuplicatePolicyError) {
      return { error: err.message, fieldErrors: { name: [err.message] } };
    }
    throw err;
  }
  revalidatePath("/dashboard/policies");
  return { ok: true, message: "Policy created and v1 published." };
}

// --- Publish a new version of an existing policy ---------------------------
export async function publishVersionAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { organizationId, email } = await requireAdmin();
  const policyId = String(formData.get("policyId") ?? "");
  if (!policyId) return { error: "Missing policy." };

  const fields = await versionFields(formData);
  if (fields.tooLarge) return { error: "PDF exceeds the 10 MB limit." };

  const parsed = publishVersionSchema.safeParse({
    contentType: fields.contentType,
    body: fields.body,
    pdfBase64: fields.pdfBase64,
    pdfFilename: fields.pdfFilename,
    effectiveDate: fields.effectiveDate,
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const version = await publishVersion(organizationId, policyId, parsed.data, email);
  if (!version) return { error: "Policy not found." };

  revalidatePath(`/dashboard/policies/${policyId}`);
  return { ok: true, message: `Published v${version.versionNumber}.` };
}

// --- Target a version at an audience ---------------------------------------
export async function targetAudienceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { organizationId, email } = await requireAdmin();
  const policyId = String(formData.get("policyId") ?? "");
  const versionId = String(formData.get("versionId") ?? "");
  if (!policyId || !versionId) return { error: "Choose a version to target." };

  const parsed = createAssignmentSchema.safeParse({
    audienceType: formData.get("audienceType"),
    audienceValue: formData.get("audienceValue") ?? "",
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const assignment = await createAssignment(
    organizationId,
    versionId,
    parsed.data,
    email,
  );
  if (!assignment) return { error: "Version not found." };

  revalidatePath(`/dashboard/policies/${policyId}`);
  return { ok: true, message: "Audience targeted." };
}
