// Zod schemas for Axarium API inputs. Per repo convention (CLAUDE.md) all
// external input is validated with zod before it reaches the persistence layer.
import { z } from "zod";

const issuePrefix = z
  .string()
  .regex(
    /^[A-Z][A-Z0-9]{1,9}$/,
    "issuePrefix must be 2-10 uppercase letters/digits starting with a letter",
  );

const agentSlug = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{0,63}$/,
    "slug must be lowercase alphanumeric/hyphen, 1-64 chars",
  );

export const createCompanySchema = z.object({
  name: z.string().trim().min(1).max(200),
  issuePrefix,
  description: z.string().max(2000).optional(),
  mission: z.string().max(4000).optional(),
  iconConfig: z.record(z.unknown()).optional(),
});

// issuePrefix is intentionally immutable after creation so existing issue
// identifiers never drift.
export const updateCompanySchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().max(2000).nullable(),
    mission: z.string().max(4000).nullable(),
    status: z.enum(["active", "archived"]),
    iconConfig: z.record(z.unknown()).nullable(),
  })
  .partial();

const budget = z.number().nonnegative().finite();

// Full agent status set (mirrors the AxAgentStatus enum). `running` is a derived
// runtime state (an agent with a live run) rather than a stored status.
export const agentStatus = z.enum([
  "draft",
  "active",
  "idle",
  "paused",
  "budget_paused",
  "error",
  "terminated",
]);

const concurrencyLimit = z.number().int().min(1).max(100);

export const createAgentSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: agentSlug,
  title: z.string().max(200).optional(),
  description: z.string().max(4000).optional(),
  responsibilities: z.string().max(8000).optional(),
  status: agentStatus.optional(),
  managerAgentId: z.string().min(1).optional(),
  adapterType: z.string().trim().min(1).max(100),
  adapterConfig: z.record(z.unknown()).optional(),
  monthlyBudget: budget.optional(),
  currency: z.string().length(3).optional(),
  concurrencyLimit: concurrencyLimit.optional(),
  heartbeatEnabled: z.boolean().optional(),
  heartbeatSchedule: z.string().max(200).optional(),
});

export const updateAgentSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    title: z.string().max(200).nullable(),
    description: z.string().max(4000).nullable(),
    responsibilities: z.string().max(8000).nullable(),
    status: agentStatus,
    // null clears the reporting line; a value re-parents (cycle-checked).
    managerAgentId: z.string().min(1).nullable(),
    adapterType: z.string().trim().min(1).max(100),
    adapterConfig: z.record(z.unknown()).nullable(),
    monthlyBudget: budget.nullable(),
    currency: z.string().length(3),
    concurrencyLimit,
    heartbeatEnabled: z.boolean(),
    heartbeatSchedule: z.string().max(200).nullable(),
  })
  .partial();

// Query params for GET /agents (all optional; coerced from the query string).
export const listAgentsQuerySchema = z.object({
  status: agentStatus.optional(),
  managerId: z.string().min(1).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  cursor: z.string().min(1).optional(),
});

const isoDate = z.string().datetime();

export const createIssueSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(20000).optional(),
  status: z
    .enum([
      "backlog",
      "todo",
      "in_progress",
      "in_review",
      "done",
      "blocked",
      "cancelled",
    ])
    .optional(),
  priority: z.enum(["critical", "high", "medium", "low"]).optional(),
  assigneeAgentId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  goalId: z.string().min(1).optional(),
  parentIssueId: z.string().min(1).optional(),
  dueAt: isoDate.optional(),
});

export const updateIssueSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    description: z.string().max(20000).nullable(),
    status: z.enum([
      "backlog",
      "todo",
      "in_progress",
      "in_review",
      "done",
      "blocked",
      "cancelled",
    ]),
    priority: z.enum(["critical", "high", "medium", "low"]),
    // null unassigns; a value assigns (validated same-company).
    assigneeAgentId: z.string().min(1).nullable(),
    parentIssueId: z.string().min(1).nullable(),
    dueAt: isoDate.nullable(),
  })
  .partial();

export const createCommentSchema = z.object({
  body: z.string().trim().min(1).max(20000),
});

export const updateCommentSchema = z.object({
  body: z.string().trim().min(1).max(20000),
});

// Checkout/checkin: `agentId` identifies the agent taking (or releasing) the
// cooperative lock. On checkin it is optional — an omitted agentId means a
// board operator is force-releasing the lock.
export const checkoutSchema = z.object({
  agentId: z.string().min(1),
});

export const checkinSchema = z.object({
  agentId: z.string().min(1).optional(),
});

export const createRunSchema = z.object({
  agentId: z.string().min(1).optional(),
  issueId: z.string().min(1).optional(),
  trigger: z.string().max(200).optional(),
  triggerType: z.string().max(100).optional(),
  triggerId: z.string().max(200).optional(),
  sessionId: z.string().max(200).optional(),
  input: z.record(z.unknown()).optional(),
  meta: z.record(z.unknown()).optional(),
});

export const updateRunSchema = z
  .object({
    status: z.enum(["queued", "running", "succeeded", "failed", "cancelled"]),
    error: z.string().max(4000).nullable(),
  })
  .partial();

export const createRunEventSchema = z.object({
  type: z.string().trim().min(1).max(100),
  payload: z.record(z.unknown()).optional(),
});

export const decideApprovalSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().max(2000).optional(),
});

export const recordCostSchema = z.object({
  agentId: z.string().min(1).optional(),
  runId: z.string().min(1).optional(),
  amount: z.number().nonnegative().finite(),
  currency: z.string().length(3).optional(),
  kind: z.string().max(100).optional(),
  quantity: z.number().optional(),
  meta: z.record(z.unknown()).optional(),
});

export type CreateRunInput = z.infer<typeof createRunSchema>;
export type UpdateRunInput = z.infer<typeof updateRunSchema>;
export type CreateRunEventInput = z.infer<typeof createRunEventSchema>;
export type DecideApprovalInput = z.infer<typeof decideApprovalSchema>;
export type RecordCostInput = z.infer<typeof recordCostSchema>;

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CreateAgentInput = z.infer<typeof createAgentSchema>;
export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
export type ListAgentsQueryInput = z.infer<typeof listAgentsQuerySchema>;
export type CreateIssueInput = z.infer<typeof createIssueSchema>;
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(4000).optional(),
  type: z.string().max(100).optional(),
  status: z.enum(["active", "completed", "paused", "archived"]).optional(),
  parentGoalId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  ownerAgentId: z.string().min(1).optional(),
  targetValue: z.number().optional(),
  currentValue: z.number().optional(),
  unit: z.string().max(50).optional(),
  dueAt: z.string().datetime().optional(),
});
export type CreateGoalInput = z.infer<typeof createGoalSchema>;

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  key: z.string().trim().min(1).max(20).optional(),
  description: z.string().max(4000).optional(),
  status: z.enum(["planning", "active", "paused", "done"]).optional(),
  leadAgentId: z.string().min(1).optional(),
  goalId: z.string().min(1).optional(),
  budget: z.number().nonnegative().optional(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const createSkillSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).optional(),
  content: z.string().min(1).max(50000),
  status: z.enum(["draft", "active", "archived"]).optional(),
  source: z.string().max(200).optional(),
  version: z.string().max(50).optional(),
});
export type CreateSkillInput = z.infer<typeof createSkillSchema>;

export const createRoutineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional(),
  ownerAgentId: z.string().min(1).optional(),
  schedule: z.string().max(200).optional(),
  timezone: z.string().max(100).optional(),
  enabled: z.boolean().optional(),
  projectId: z.string().min(1).optional(),
  goalId: z.string().min(1).optional(),
});
export type CreateRoutineInput = z.infer<typeof createRoutineSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CheckinInput = z.infer<typeof checkinSchema>;
