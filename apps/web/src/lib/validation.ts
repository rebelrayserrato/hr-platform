// Shared zod schemas for untrusted input. Per CLAUDE.md, every external input
// is validated; these schemas are the single source of truth on client and
// server.
import { z } from "zod";

export const createEmployeeSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  workEmail: z.string().trim().toLowerCase().email("Valid work email required").max(320),
  title: z.string().trim().max(150).optional().or(z.literal("").transform(() => undefined)),
  // HTML date input sends "YYYY-MM-DD"; allow empty to mean "not set".
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateTaskSchema = z.object({
  status: z.enum(["PENDING", "DONE"]),
});

export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

// Dev-only email login (no password). Used solely by the guarded `dev-login`
// Auth.js provider; real auth must validate a credential, not just an email.
export const devLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email required").max(320),
});

export type DevLoginInput = z.infer<typeof devLoginSchema>;
