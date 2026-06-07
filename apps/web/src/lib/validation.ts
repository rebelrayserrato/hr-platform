// Shared zod schemas for untrusted input. Per CLAUDE.md, every external input
// is validated; these schemas are the single source of truth on client and
// server.
//
// PII minimization (RAYAAAA-13): the employee schemas accept ONLY the permitted
// roster fields. There is deliberately no SSN/DOB/home-address/compensation
// field anywhere here.
import { z } from "zod";

/** Optional free-text field: trims, caps length, treats "" as absent. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v === "" ? undefined : v));

export const employmentStatusSchema = z.enum(["ACTIVE", "TERMINATED"]);
export type EmploymentStatusInput = z.infer<typeof employmentStatusSchema>;

// Create / edit an employee (manual add + edit form).
export const createEmployeeSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  workEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Valid work email required")
    .max(320),
  department: optionalText(120),
  location: optionalText(120),
  jurisdiction: optionalText(120),
});
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

// Edit allows changing employment status too (deactivate/reactivate).
export const updateEmployeeSchema = createEmployeeSchema.extend({
  employmentStatus: employmentStatusSchema,
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

// One parsed CSV row, before persistence. Mirrors createEmployeeSchema but is
// applied per-row by the CSV importer so malformed rows can be reported
// individually rather than failing the whole upload.
export const csvEmployeeRowSchema = createEmployeeSchema;
export type CsvEmployeeRow = z.infer<typeof csvEmployeeRowSchema>;

// Shared password field: 8-char minimum sanity bound (not a strength policy),
// 200-char cap to bound per-attempt hashing work. Reused by sign-up and login.
const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(200);

// Create a new organization + its first admin (the sign-up flow). The admin sets
// a password here so they can authenticate via the production credential
// provider (RAYAAAA-37) — there is no other path to a first credential.
export const createOrgSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(1, "Organization name is required")
    .max(160),
  adminEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Valid admin email required")
    .max(320),
  adminName: optionalText(160),
  adminPassword: passwordField,
});
export type CreateOrgInput = z.infer<typeof createOrgSchema>;

// Dev-only email login (no password). Used solely by the guarded `dev-login`
// Auth.js provider; real auth must validate a credential, not just an email.
export const devLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email required").max(320),
});
export type DevLoginInput = z.infer<typeof devLoginSchema>;

// Production credential login (email + password). Backs the `password` Auth.js
// provider in apps/web/src/auth.ts. Uses the shared `passwordField` bounds; the
// scrypt cost itself lives in @hr/db.
export const credentialsLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email required").max(320),
  password: passwordField,
});
export type CredentialsLoginInput = z.infer<typeof credentialsLoginSchema>;

// --- Onboarding tracker (RAYAAAA-4) ----------------------------------------
// The only mutable input is a checklist task's status.
export const updateTaskSchema = z.object({
  status: z.enum(["PENDING", "DONE"]),
});
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

// --- Policy versioning (RAYAAAA-14) ----------------------------------------
// A published version carries content as EITHER rich text (`body`) OR an
// uploaded PDF (`pdfBase64` + `pdfFilename`), selected by `contentType`. The
// action layer turns an uploaded File into base64 before validation so the
// schema stays a pure, shareable contract.

export const policyContentTypeSchema = z.enum(["PDF", "RICH_TEXT"]);
export type PolicyContentType = z.infer<typeof policyContentTypeSchema>;

export const audienceTypeSchema = z.enum(["ALL", "DEPARTMENT", "LOCATION"]);
export type AudienceTypeInput = z.infer<typeof audienceTypeSchema>;

const policyNameField = z
  .string()
  .trim()
  .min(1, "Policy name is required")
  .max(200);

// Bound rich-text size and PDF payload to keep a single publish request and its
// row a sane size (PDF is base64, ~33% larger than the binary).
const RICH_TEXT_MAX = 500_000;
const PDF_BASE64_MAX = 14_000_000; // ~10 MiB of binary PDF.

// Fields common to creating a policy's first version and publishing a new one.
const versionContentShape = {
  contentType: policyContentTypeSchema,
  body: optionalText(RICH_TEXT_MAX),
  pdfBase64: z.string().max(PDF_BASE64_MAX).optional(),
  pdfFilename: optionalText(255),
  effectiveDate: z.coerce.date({
    errorMap: () => ({ message: "Valid effective date required" }),
  }),
};

// Exactly one content channel must be populated, matching `contentType`.
const refineVersionContent = (
  val: { contentType: PolicyContentType; body?: string; pdfBase64?: string; pdfFilename?: string },
  ctx: z.RefinementCtx,
) => {
  if (val.contentType === "RICH_TEXT") {
    if (!val.body) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body"], message: "Policy text is required" });
    }
  } else if (!val.pdfBase64) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["pdf"], message: "A PDF file is required" });
  }
};

// Create a policy AND publish its first version in one step.
export const createPolicySchema = z
  .object({ name: policyNameField, ...versionContentShape })
  .superRefine(refineVersionContent);
export type CreatePolicyInput = z.infer<typeof createPolicySchema>;

// Publish a new version of an existing policy.
export const publishVersionSchema = z
  .object(versionContentShape)
  .superRefine(refineVersionContent);
export type PublishVersionInput = z.infer<typeof publishVersionSchema>;

// Target a version at an audience. A department/location value is required
// unless the audience is everyone.
export const createAssignmentSchema = z
  .object({
    audienceType: audienceTypeSchema,
    audienceValue: optionalText(120),
  })
  .superRefine((val, ctx) => {
    if (val.audienceType !== "ALL" && !val.audienceValue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["audienceValue"],
        message: "Choose a department or location to target",
      });
    }
  });
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

// --- Acknowledgement (RAYAAAA-22) ------------------------------------------
// The employee-supplied half of an acknowledgement: which version, the typed
// name (method), and the checkbox affirmation. The server captures the rest —
// employee id, server timestamp, IP, user-agent — which is never client-trusted.
export const acknowledgePolicySchema = z.object({
  policyVersionId: z.string().min(1, "Missing policy version").max(64),
  typedName: z
    .string()
    .trim()
    .min(1, "Type your full name to acknowledge")
    .max(200),
  // An HTML checkbox submits "on" when ticked and is absent otherwise; require
  // an explicit affirmative so a record is never written without the checkbox.
  affirm: z
    .union([z.literal("on"), z.literal("true"), z.boolean()])
    .refine((v) => v === "on" || v === "true" || v === true, {
      message: "You must confirm you have read the policy",
    }),
});
export type AcknowledgePolicyInput = z.infer<typeof acknowledgePolicySchema>;
