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

// Create a new organization + its first admin (the sign-up flow).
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
});
export type CreateOrgInput = z.infer<typeof createOrgSchema>;

// Dev-only email login (no password). Used solely by the guarded `dev-login`
// Auth.js provider; real auth must validate a credential, not just an email.
export const devLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email required").max(320),
});
export type DevLoginInput = z.infer<typeof devLoginSchema>;
